// The CLI owns dispatch. The host supplies worker IDs. This records assignments
// and ordered submissions, but cannot authenticate a host or detect off-tool work.
const fs = require('node:fs')
const path = require('node:path')
const { assert, read, write, hash, inside, snapshot } = require('./files')
const stamp = (value) => hash(JSON.stringify(value))
const normalize = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const text = { type: 'string', pattern: '\\S' }
function row(keys) {
  return {
    type: 'object',
    additionalProperties: false,
    required: keys,
    properties: Object.fromEntries(keys.map((k) => [k, text])),
  }
}
const approval = {
  type: 'object',
  additionalProperties: false,
  required: ['sources', 'destinations'],
  properties: {
    sources: {
      type: 'array',
      minItems: 2,
      items: row(['id', 'observed', 'decision', 'without']),
    },
    destinations: {
      type: 'array',
      minItems: 1,
      items: row(['id', 'source', 'entry', 'outcome', 'returnTo']),
    },
  },
}
const schema = {
  oneOf: [
    approval,
    {
      type: 'object',
      additionalProperties: false,
      required: ['revise'],
      properties: { revise: text },
    },
  ],
}
function checkpoint(s) {
  const { workflow, ...state } = s
  return stamp({
    ...state,
    events: workflow?.events || [],
    assignments: workflow?.assignments || {},
  })
}
function initialize(root, s) {
  s.workflow = { version: 1, assignments: {}, events: [], state: checkpoint(s) }
  write(path.join(root, 'workflow.json'), {
    version: 1,
    brief: stamp(s.brief),
    scope: s.scope,
  })
}
function check(root, s) {
  const marker = path.join(root, 'workflow.json')
  if (!s.workflow && !fs.existsSync(marker)) return
  assert(
    s.workflow?.version === 1 &&
      read(marker).brief === stamp(s.brief) &&
      s.workflow.state === checkpoint(s),
    'Workflow state changed outside the coordinator',
  )
}
function packed(s, folder) {
  if (!s.workflow) return
  for (const id of s.pending) {
    const file = inside(folder, id + '/packet.json')
    const previous = s.workflow.assignments[id]
    assert(!previous?.actor, 'Already dispatched ' + id)
    s.workflow.assignments[id] = { file, packet: hash(fs.readFileSync(file)) }
  }
  s.workflow.state = checkpoint(s)
}
// A returning maker can continue their own work. An independent judgement
// always requires a fresh context. Resolve compose against the choice at
// assignment time, since a later screen revision can change that choice.
function workGroup(s, id) {
  if (!s.workflow || !s.artDirection) return
  if (id === 'research' || id === 'build') return id
  const slot = id === 'compose' ? s.selectedKitId : id
  if (/^(?:brand|kit)-\d+$/.test(slot)) return slot.replace('kit-', 'brand-')
}
function canContinue(s, id, entry) {
  const group = workGroup(s, id)
  return Boolean(group && group === entry.workGroup)
}
function previousAgent(s, id) {
  return s.log.findLast((e) => canContinue(s,id,e) &&
    !s.workflow.events.some(v => normalize(v.replacedAgent) === normalize(e.actor)))?.actor
}
function assign(s, id, actor, reason) {
  const a = s.workflow?.assignments[id]
  assert(
    s.pending.includes(id) &&
      a &&
      (reason === undefined ? !a.actor : a.actor && reason.trim()),
    'Pack this pending assignment before dispatch',
  )
  const name = normalize(actor)
  assert(
    name &&
      !['root', '/root', 'self', 'coordinator', 'manual', 'parent'].includes(
        name,
      ) &&
      !s.log.some((e) => normalize(e.actor) === name && !canContinue(s, id, e)) &&
      !s.workflow.events.some((e) => normalize(e.replacedAgent) === name) &&
      !Object.values(s.workflow.assignments).some(
        (e) => normalize(e.actor) === name,
      ),
    'Use a fresh independent agent ID',
  )
  assert(
    hash(fs.readFileSync(a.file)) === a.packet,
    'Assignment packet changed',
  )
  if (reason)
    s.workflow.events.push({
      id,
      replacedAgent: a.actor,
      reason,
      time: new Date().toISOString(),
    })
  a.actor = actor.trim()
  const group = workGroup(s, id)
  if (group) a.workGroup = group
  a.assignedAt = new Date().toISOString()
  s.workflow.state = checkpoint(s)
  return { id, agent: a.actor, packet: a.file }
}
function verify(s, id, actor) {
  if (!s.workflow) return
  const a = s.workflow.assignments[id]
  assert(
    a?.actor && a.actor === actor?.trim(),
    'Use pack and assign with a fresh agent before send',
  )
  assert(
    hash(fs.readFileSync(a.file)) === a.packet,
    'Assignment packet changed',
  )
}
function record(s, id, before) {
  if (!s.workflow) return
  const w = s.workflow
  const entry = s.log.length > before ? s.log.at(-1) : null
  if (entry) {
    const a = w.assignments[id]
    assert(a?.actor === entry.actor, 'Missing agent assignment')
    Object.assign(entry, { packet: a.packet, assignedAt: a.assignedAt })
    if (a.workGroup) entry.workGroup = a.workGroup
    delete w.assignments[id]
    s.head = stamp(entry)
  }
  w.events.push({
    id,
    ...(id==='retry' ? {reason:s.resumeNote} : {}),
    ...(s.artDirection && id==='select' ? {
      choice: s.stage==='kit' ? s.explicitKitChoice : 'approve',
      board: s.selectedBrand.digest,
    } : {}),
    head: s.head,
    stage: s.stage,
    pending: [...s.pending],
    time: new Date().toISOString(),
  })
  w.state = checkpoint(s)
}
function views(s) {
  return (
    s.discovery.appCompleteness?.realViews ||
    s.discovery.journeys.map((j) => j.id)
  )
}
function portfolio(s, d, dest) {
  const sources = d.portfolio?.sources || d.references
  assert(sources?.length >= 2, 'Missing source portfolio')
  const dir = path.join(dest, 'portfolio')
  fs.mkdirSync(dir,{recursive:true})
  if (d.portfolio?.screenshot)
    fs.copyFileSync(d.portfolio.screenshot, path.join(dir, 'overview.png'))
  const rows = sources.map((r, i) => {
    const evidence = d.evidence?.find((e) => e.id === r.id) || r
    const url = r.url || r.source
    assert(
      /^https?:\/\//i.test(url) && new URL(url).hostname,
      'Use direct source URLs',
    )
    const image = 'frame-' + (i + 1) + '.png'
    fs.copyFileSync(r.image, path.join(dir, image))
    const result = {
      id: r.id,
      title: r.title,
      url,
      image,
      locator: evidence.locator || r.region,
      observation: evidence.observation,
      decision: r.decision || r.transfer,
      without: r.without || r.limit,
    }
    assert(
      Object.values(result).every((v) => typeof v === 'string' && v.trim()),
      'Incomplete portfolio record ' + r.id,
    )
    return result
  })
  // Keep the full set of secondary references accessible from the exported portfolio.
  const extras = (d.evidence || []).filter(
    (r) => !rows.some((src) => src.id === r.id),
  )
  const details = extras.map(({ image, ...r }, i) => {
    const file = 'detail-' + (i + 1) + '.png'
    fs.copyFileSync(image, path.join(dir, file))
    return { ...r, image: file }
  })
  write(path.join(dir, 'evidence.json'), details)
  const index = path.join(dir, 'index.html')
  write(path.join(dir, 'sources.json'), rows)
  const cards = rows
    .map(
      (r) =>
        `<article><a href="${r.image}"><img src="${r.image}" alt="${escape(r.title)}"></a><div><h2><a href="${escape(r.url)}">${escape(r.title)}</a></h2><small>${escape(r.id)} / ${escape(r.locator)}</small><p>${escape(r.observation)}</p><h3>Decision</h3><p>${escape(r.decision)}</p><h3>Without this reference</h3><p>${escape(r.without)}</p></div></article>`,
    )
    .join('')
  const appendix = details
    .map(
      (r) =>
        `<article><a href="${r.image}"><img loading="lazy" src="${r.image}" alt="${escape(r.title)}"></a><div><h2>${escape(r.title)}</h2><p>${escape(r.id)} / ${escape(r.locator)}</p><p>${escape(r.observation)}</p><small>${escape(r.url)}</small></div></article>`,
    )
    .join('')
  fs.writeFileSync(
    index,
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Source portfolio</title><style>body{margin:4vw auto;max-width:1300px;padding:0 4vw;font:17px/1.5 system-ui;color:#222;overflow-wrap:anywhere}article{display:grid;grid-template-columns:58% auto;gap:3vw;padding:2em 0;border-top:1px solid #aaa}h2,h3,p{margin:0 0 .65rem}h3{font-size:1rem}a{color:inherit}img{width:100%;max-height:80vh;object-fit:contain;object-position:top left}@media(max-width:750px){article{display:block}}</style><h1>Source portfolio</h1><p>${escape(s.brief)}</p>${s.scoutCounts?'<p><a href="scouting/index.html">All '+s.scoutCounts.total+' inspected works and exclusions</a></p>':''}${cards}${appendix ? '<h2>Additional evidence</h2>' + appendix : ''}</html>`,
  )
  s.portfolioIndex = index
}
function portfolioSchema(s) {
  if(!s.scouting)return schema
  const result=structuredClone(schema)
  const form=result.oneOf[0]
  form.properties.selection={type:'array',minItems:20,items:row(['id','reason'])}
  form.required.push('selection')
  return result
}
function packet(s, base) {
  return {
    version: 1,
    id: 'portfolio',
    role: 'portfolio',
    tools: { directory: base },
    schema:portfolioSchema(s),
    instructions: (s.scouting?'Open the scouting gallery. Check all credits and actual images. Give a selection reason for keeping or rejecting every ID. A social post can be about anything. Judge its visual lesson independently of its subject. Return copied works, irrelevant adjacent fields, multiple posts of the same work, generated concepts and generic art direction for fresh research. Never approve a utility reference as the visual lead solely because its controls work. ':'') +
      'Independent product editor. Inspect the archived source portfolio and each full frame. Verify each claim and removal consequence against the original. Walk the destinations. Supply one source review per ID and one entry, outcome and continuation per destination, citing an inspected source. If material is missing or unsupported, return only {"revise":"specific missing evidence"} for fresh research before signing off. Read skills/product-editor/SKILL.md.',
    data: {
      brief: s.brief,
      index: s.portfolioIndex,
      ...(s.scouting?{scouting:s.field.scouting,counts:s.scoutCounts}:{}),
      sources: read(path.join(path.dirname(s.portfolioIndex), 'sources.json')),
      destinations: views(s),
      evidence: s.field.evidence,
    },
  }
}
function review(s, d) {
  assert(
    new (require('ajv'))().validate(portfolioSchema(s), d),
    'Invalid independent portfolio review',
  )
  if (d.revise) return
  const ids = read(
    path.join(path.dirname(s.portfolioIndex), 'sources.json'),
  ).map((e) => e.id)
  const exact = (list, required) =>
    list.length === required.length &&
    required.every((id) => list.some((v) => v.id === id))
  assert(
    exact(d.sources, ids) && exact(d.destinations, views(s)),
    'Review each source and destination once',
  )
  if(s.scouting){
    assert(exact(d.selection,s.field.scouting.map(r=>r.id)), 'Review all explored work once')
    assert(new Set(d.selection.map(r=>normalize(r.reason))).size===d.selection.length,'Give individual selection reasons')
  }
  const allowed = new Set(
    (s.field.evidence || s.field.portfolio?.sources || s.field.references)
      .filter((r) => !s.wholeProduct || r.kind === 'web')
      .map((r) => r.id),
  )
  assert(
    d.destinations.every((v) => allowed.has(v.source)),
    'Missing live destination evidence',
  )
  for (const field of ['observed', 'decision', 'without'])
    assert(
      new Set(d.sources.map((v) => normalize(v[field]))).size === ids.length,
      'Give distinct source findings',
    )
  s.portfolioReview = d
}
function audit(s) {
  assert(
    s.workflow && s.workflow.state === checkpoint(s),
    'Missing coordinated workflow',
  )
  const steps = s.log.map(
    ({ id, actor, assignedAt, packet, time, digest, workGroup }) => ({
      id,
      actor,
      ...(workGroup ? {workGroup} : {}),
      assignedAt,
      packet,
      time,
      digest,
    }),
  )
  const seen = new Map()
  for (const step of steps) {
    const actor = normalize(step.actor)
    if (step.workGroup) {
      const expected = step.id === 'compose' ? /^brand-[1-6]$/.test(step.workGroup)
        : workGroup(s, step.id) === step.workGroup
      assert(s.artDirection && expected, 'Unexpected worker role')
    }
    assert(step.packet && step.assignedAt && actor &&
      (!seen.has(actor) || (step.workGroup && seen.get(actor) === step.workGroup)),
      'Missing or reused agent')
    seen.set(actor, step.workGroup)
  }
  const done =
    s.stage === (s.scope === 'design' ? 'design-ready' : 'complete') &&
    s.pending.length === 0
  const decisions = (s.preview === 'studio' || s.preview === 'staged') && done
    ? (s.scope === 'design' ? s.selected : s.best)?.specFile
    : s.trace && done ? (s.scope === 'design' ? s.selected : s.best)?.decisionFile : undefined
  if (done) {
    if (s.trace) assert(decisions && fs.existsSync(decisions), 'Missing reviewed screen evidence')
    const ids = steps.map((e) => e.id)
    const requireStep = (id, after = -1) => {
      const pos = ids.indexOf(id, after + 1)
      assert(pos >= 0, 'Missing required step ' + id)
      return pos
    }
    assert(
      !Object.keys(s.workflow.assignments).length,
      'Pending assignments remain',
    )
    let previous = requireStep('discover')
    if (s.preview === 'staged') {
      previous = requireStep('research', previous)
      assert(s.portfolioIndex, 'Missing archived Benchmark & Craft DNA board')
      const kits = Array.from({ length: s.directions }, (_, i) => 'kit-' + (i + 1))
      if (s.brandFirst) {
        previous = Math.max(...require('./brand-board').slots(s).map(id => requireStep(id, previous)))
        previous = requireStep('curator', previous)
        previous = requireStep(s.selectedKitId, previous)
      } else previous = Math.max(...kits.map((id) => requireStep(id, previous)))
      previous = requireStep('compose', previous)
      previous = requireStep('critic', previous)
      if (s.manual) {
        const selects = s.workflow.events.filter((e) => e.id === 'select')
        if (s.artDirection) {
          const chosen = selects.filter(e=>e.board===s.selectedBrand.digest)
          assert(chosen.some(e=>e.stage==='kit' && e.choice===s.explicitKitChoice &&
            s.brandComparison.map[e.choice]===s.selectedKitId.replace('kit-','brand-')), 'Missing user selection of the reviewed identity')
          if (s.screenApproval) assert(chosen.at(-1)?.choice==='approve','Missing requested screen approval')
          if (s.scope==='product') assert(s.best.coverage && fs.existsSync(s.best.coverage),'Missing runtime coverage')
        } else assert(selects.length >= 2, 'Missing explicit user approvals for Stage 1 (kit) and Stage 2 (key screen)')
      }
    } else if (s.preview === 'studio') {
      previous = requireStep('research', previous)
      assert(s.portfolioIndex, 'Missing archived Mood & Craft Board')
      const studios = Array.from({ length: s.directions }, (_, i) => 'studio-' + (i + 1))
      previous = Math.max(...studios.map((id) => requireStep(id, previous)))
      previous = requireStep('critic', previous)
      if (s.manual)
        assert(
          s.workflow.events.some((e) => e.id === 'select'),
          'Missing explicit selection',
        )
    } else if (s.scope !== 'edit' || s.expand) {
      previous = requireStep('portfolio', requireStep('research', previous))
      assert(
        s.portfolioReview && s.portfolioIndex,
        'Missing approved portfolio',
      )
      if (s.preview === 'fast') {
        for (const role of ['kit', 'inspect', 'author', 'jury', 'compare']) {
          const names =
            role === 'jury'
              ? ['jury']
              : Array.from(
                  { length: s.directions },
                  (_, i) => role + '-' + (i + 1),
                )
          previous = Math.max(...names.map((id) => requireStep(id, previous)))
        }
      } else {
        previous = requireStep('editor', previous)
        if (s.scope !== 'edit') {
          for (const role of [
            s.atlases ? 'aesthetic' : 'bind',
            'identity',
            'author',
          ]) {
            const slots = Array.from(
              { length: s.directions },
              (_, i) => role + '-' + (i + 1),
            )
            previous = Math.max(...slots.map((id) => requireStep(id, previous)))
          }
          previous = requireStep('craft', requireStep('jury', previous))
          if (s.scope === 'design') requireStep('art', previous)
        }
      }
      if (s.manual)
        assert(
          s.workflow.events.some((e) => e.id === 'select'),
          'Missing explicit selection',
        )
    }
    if (s.scope !== 'design') {
      if (s.preview !== 'fast' && s.preview !== 'studio' && s.preview !== 'staged') previous = requireStep('plan', previous)
      const build = requireStep('build', previous)
      requireStep(s.scope === 'edit' ? 'experience' : 'art', build)
      requireStep('technical', build)
    }
  }
  return {
    done,
    ...(s.artDirection && s.best?.coverage ? {coverage:s.best.coverage} : {}),
    ...(done && s.artDirection>=3 ? { comparisons:require('./task-comparison').handoff(s) } : {}),
    stage: s.stage,
    pending: s.pending,
    portfolio: s.portfolioIndex,
    decisions,
    scouting:s.scoutCounts,
    steps,
    events: s.workflow.events,
  }
}
function deliver(s, dest) {
  const report = audit(s)
  assert(report.done, 'Finish all pending stages before export')
  const folder = path.resolve(dest) + '.review'
  assert(
    !fs.existsSync(folder) && !fs.existsSync(dest),
    'Use a fresh export and review destination',
  )
  fs.mkdirSync(folder, { recursive: true })
  if (s.artDirection) {
    snapshot(s.selectedBrand.editable, path.join(folder,'identity'))
    const b = s.selectedBrand
    // Keep an intelligible handoff next to the files, with no paths into the journal.
    write(path.join(folder, 'identity.json'), {
      name: b.name, idea: b.idea, signatureRule: b.signatureRule, exception: b.exception,
      source: 'identity', entry: b.artwork.entry, tool: b.artwork.tool, mark: b.mark,
      palette: b.palette, type: b.typeProof, inputs: b.artwork.inputs, interaction: b.interaction,
      board: 'spec/brand-board.png',
      ...(b.uses ? {uses:'spec/applications.png',provisional:b.provisional} : {}),
    })
    if (report.coverage) {
      snapshot(path.dirname(report.coverage),path.join(folder,'coverage'))
      report.coverage = 'coverage/index.html'
    }
  }
  if (report.portfolio) {
    snapshot(path.dirname(report.portfolio), path.join(folder, 'portfolio'))
    if (s.artDirection >= 2 && s.plannedModes)
      write(path.join(folder, 'portfolio', 'product.json'), s.discovery)
    if (s.portfolioReview) write(path.join(folder, 'editor.json'), s.portfolioReview)
    report.portfolio = 'portfolio/index.html'
  }
  if (report.decisions) {
    const sub = s.preview === 'studio' || s.preview === 'staged' ? 'spec' : 'decisions'
    snapshot(path.dirname(report.decisions), path.join(folder, sub))
    report.decisions = sub + '/index.html'
    const page = path.join(folder, report.portfolio)
    const html = fs.readFileSync(page, 'utf8')
    if (s.artDirection) {
      const tr = (ru, en) => /[а-яё]/i.test(s.brief) ? ru : en
      const links = [
        ['spec/index.html', tr('Айдентика и экран', 'Identity and key screen')],
        ['identity.json', tr('Исходники и лицензии', 'Sources and licences')],
        ...(report.coverage ? [[report.coverage, tr('Проверка продукта', 'Runtime evidence')]] : []),
      ]
      const nav = links.map(([href, title]) => `<a href="../${href}">${title}</a>`).join('')
      fs.writeFileSync(page, html.replace('<div class="contents">', '<div class="contents">' + nav))
    } else {
      fs.writeFileSync(page, html.replace('</h1>', `</h1><p><a href="../${sub}/index.html">${s.preview === 'studio' || s.preview === 'staged' ? 'System Design Spec and visual iterations' : 'Screen decisions and sources'}</a></p>`))
    }
  }
  write(path.join(folder, 'workflow.json'), report)
  return {
    report: path.join(folder, 'workflow.json'),
    ...(s.artDirection ? {
      identity: path.join(folder,'identity'), identityGuide: path.join(folder, 'identity.json'),
      productMap: path.join(folder,'portfolio','product.html'),
    } : {}),
    ...(report.coverage ? {coverage:path.join(folder,report.coverage)} : {}),
    ...(report.decisions ? { decisions: path.join(folder, report.decisions) } : {}),
    portfolio: report.portfolio && path.join(folder, report.portfolio),
  }
}
function syncState(s) {
  if (!s.workflow) return
  s.workflow.state = checkpoint(s)
}
module.exports = {
  initialize,
  check,
  packed,
  previousAgent,
  canContinue,
  assign,
  verify,
  record,
  syncState,
  portfolio,
  packet,
  review,
  audit,
  deliver,
}
