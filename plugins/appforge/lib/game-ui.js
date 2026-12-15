const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { assert, hash, png, write } = require('./files')
const lessons = require('../skills/game-studio/ui.json')
const byRole = {
  discover: 'riot x114',
  research: 'event frost ghost',
  editor: 'riot x114 x112',
  aesthetic: 'event nplus ghost',
  identity: 'pentiment cyrillic type icon',
  author: 'interactive epic x114 motion',
  maker: 'touch clarity x103',
  critic: 'interactive slop icon clarity',
  jury: 'returnal x114 type nplus',
  craft: 'motion ghost',
  plan: 'x112 x103',
  build: 'portable loc x101 epic',
  art: 'event pentiment x102',
  experience: 'x114 icon x112',
  technical: 'loc x101 x103',
  finish: 'returnal interactive slop x102',
  edit: 'slop x114',
  challenge: 'event nplus',
  release: 'riot x112',
}
function select(role) {
  if (!role) return lessons
  assert(Object.hasOwn(byRole, role), 'Unknown game UI role')
  return byRole[role].split(' ').map((key) => lessons.find((r) => r.id === key))
}
const instruction = {
  research:
    'For each study cite real setup and outcome images from its own sourceIds in study.menus. Inspect the active control, price or outcome, not the marketing banner. Record what you actually saw.',
  editor:
    'Give two neutral player goals in interfaceGoals.setup and outcome. Specify what to achieve, never where to tap, a visible label or the solution. Pick meaningful first steps, including for non-combat games.',
  aesthetic:
    'Draw the actual choice and its consequence. Test two different composition ideas on this same decision. Use one physical property of a subject, not a row of themed buttons.',
  identity:
    'Develop signs, type and numerals at final size. Study local letterforms. Match one action to a press and a durable change. Make selection distinct from focus.',
  author:
    'Read skills/game-studio/interface.md under tools.directory. Supply gameArt.interfaceProof with two matched changed-state frames for the editor goals and a real type comparison. Record world signals separately. Treat all before-selection work as speculative art.',
  critic:
    'Read skills/game-studio/reading.md. Record first guesses from firstReadFrames before supporting evidence. Then inspect paired states and complete interfaceRead. A failed interface test requires revision.',
  jury: 'If interfaceRead is in the packet, follow the preview jury guide and report blockers in defects. Otherwise inspect the actual menu and outcome states independently, including signals painted inside the world. When interfaceFit is present report a named visual connection, the action distinguishable from its surrounding labels, and any unresolved defects. Request revision for defects.',
  maker:
    'After selection test the intended input, a miss and recovery. Confirm readable feedback outside the thumb.',
  build:
    'Implement approved state changes, real typography and focus. Test overflow, localization, cancel, insufficient resources when relevant and accessible feedback.',
  art: 'Check the actual runtime against approved before and after frames, type and object construction. Verify the setup, play and outcome separately.',
  finish:
    'Check setup, busy play and outcome as one family. Reject unresolved generic controls or missed signals, even with no visible overlay.',
}
function guide(game, role) {
  if (!game?.ui || !Object.hasOwn(byRole, role)) return ''
  const cards = select(role)
    .map((x) => x.id + ' — ' + x.exercise)
    .join('\n')
  return (
    '\nGame interface. ' +
    (instruction[role] || 'Apply where relevant.') +
    ' Use these checks, not a preset style. Read sources when needed via forge.js ui-lessons ' +
    role +
    '.\n' +
    cards
  )
}
const phases = ['setup', 'outcome']
function sources(inquiry) {
  const ids = phases.map((k) => inquiry.study.menus[k].ref)
  assert(
    ids.every((k) => inquiry.sourceIds.includes(k)) && new Set(ids).size === 2,
    'Cite distinct assigned setup and outcome captures',
  )
}
function stateProof(game, d, archive, inquiry) {
  const proof = d.gameArt.interfaceProof
  if (proof.exchange) {
    const { balance, price, remaining } = proof.exchange
    assert(
      price <= balance && Math.abs(balance - price - remaining) < 1e-8,
      'Check price, initial balance and remaining resource',
    )
  }
  const seen = new Set()
  const size = game.mobile ? 'mobile' : 'desktop'
  for (const phase of phases) {
    const item = proof[phase]
    if (inquiry?.study?.menus)
      assert(
        item.menuRef === inquiry.study.menus[phase].ref &&
          Object.hasOwn(d.references, item.menuRef),
        'Trace the assigned menu capture for ' + phase,
      )
    const live = png(d.contentViews[phase][size])
    const [x, y, w, h] = item.target
    assert(
      w > 0 &&
        h > 0 &&
        x >= 0 &&
        y >= 0 &&
        x + w <= live.width &&
        y + h <= live.height &&
        (w < live.width || h < live.height),
      'Locate a specific visible control inside ' + phase,
    )
    item.after = archive(item.after, phase + '-after.png', true)
    const after = png(item.after)
    assert(
      after.width === live.width && after.height === live.height,
      'Compare the same viewport for ' + phase,
    )
    const digest = hash(after.data)
    assert(
      !seen.has(digest) &&
        !Object.values(d.contentViews).some(
          (v) => hash(png(v[size]).data) === digest,
        ),
      'Show a new state of the same screen for ' + phase,
    )
    seen.add(digest)
    const [a, b, c, e] = item.feedback
    assert(
      a >= 0 &&
        b >= 0 &&
        c > 0 &&
        e > 0 &&
        a + c <= live.width &&
        b + e <= live.height,
      'Locate the changed feedback inside ' + phase,
    )
    let changed = 0
    for (let j = b; j < b + e; j++)
      for (let i = a; i < a + c; i++) {
        const n = 4 * (j * live.width + i)
        if (live.data.readUInt32BE(n) !== after.data.readUInt32BE(n)) changed++
      }
    assert(changed > 0, 'Missing feedback in declared region for ' + phase)
  }
  assert(
    proof.type.faces.length === 2 &&
      new Set(proof.type.faces.map((f) => f.trim().toLowerCase())).size === 2,
    'Compare two distinct type treatments',
  )
  const trial = proof.type.trial
  assert(
    Number.isInteger(trial) && d.trials[trial],
    'Locate the type alternative in a real trial',
  )
}
function blind(s, id, copy) {
  const c = s.concepts[id],
    size = s.game.mobile ? 'mobile' : 'desktop'
  const firstReadFrames = {},
    changes = {}
  for (const phase of ['setup', 'play', 'outcome']) {
    const view = c.contentViews[phase]
    firstReadFrames[phase] = copy(phase + '-live', view[size])
    if (phase !== 'play')
      changes[phase] = copy(
        phase + '-after',
        c.gameArt.interfaceProof[phase].after,
      )
  }
  const secondary = {}
  if (s.game.scenePreview) {
    const other = s.game.mobile ? 'desktop' : 'mobile'
    for (const phase of ['setup', 'play', 'outcome'])
      secondary[phase] = copy(phase + '-' + other, c.contentViews[phase][other])
  }
  return {
    firstReadFrames,
    changes,
    goals: s.editor.interfaceGoals,
    ...(s.game.scenePreview ? { otherSizeFrames: secondary } : {}),
  }
}
function objections(reading, concept, mobile) {
  const issues = []
  const ledger = concept?.gameArt.interfaceProof.exchange
  if (
    ledger &&
    (!reading.exchange ||
      ['price', 'balance', 'remaining'].some(
        (k) => reading.exchange[k] !== ledger[k],
      ))
  )
    issues.push(
      'The player misread price, stock or remainder. Separate their roles in the artwork and retest.',
    )
  if (concept && !ledger && reading.exchange)
    issues.push(
      'The screen suggested an unintended purchase. Clarify the action and retest.',
    )
  for (const [k, v] of Object.entries(reading.tests))
    if (!v.passed) issues.push(k + ' — ' + v.region + ' — ' + v.evidence)
  for (const phase of phases) {
    const p = reading[phase]
    if (!p.actionable) issues.push(phase + ' — ' + p.action)
    if (!mobile) continue
    if (!p.point) {
      issues.push(phase + ' — unclear first touch')
      continue
    }
    if (!concept) continue
    const frame = png(concept.contentViews[phase].mobile)
    const [x, y, w, h] = concept.gameArt.interfaceProof[phase].target
    const px = p.point[0] * frame.width,
      py = p.point[1] * frame.height
    if (px < x || py < y || px >= x + w || py >= y + h)
      issues.push(
        phase +
          ' — predicted touch misses the intended control. Check target and cue. ' +
          p.action,
      )
  }
  return issues
}
// Re-read existing choice boards, including 1.7/1.8 runs. No change to the ballot.
function audit(s, out) {
  assert(
    s.game && s.stage === 'choice' && s.presentation,
    'Expected an existing game choice',
  )
  fs.mkdirSync(out)
  const candidates = {}
  const legacy = { setup: 'hero', play: 'duel', outcome: 'reward' }
  for (const [label, id] of Object.entries(s.presentation.slots)) {
    const c = s.concepts[id]
    const clean = (key, src) => {
      const dest = path.resolve(out, label + '-' + key + '.png')
      fs.writeFileSync(dest, PNG.sync.write(png(src)), { flag: 'wx' })
      return dest
    }
    const firstReadFrames = {}
    for (const phase of Object.keys(legacy)) {
      const view = c.contentViews[phase] || c.contentViews[legacy[phase]]
      assert(view, 'Missing frame ' + phase)
      firstReadFrames[phase] = clean(
        phase,
        view[s.game.mobile ? 'mobile' : 'desktop'],
      )
    }
    const changes = {}
    if (s.game.ui)
      for (const k of phases)
        changes[k] = clean(k + '-after', c.gameArt.interfaceProof[k].after)
    candidates[label] = {
      firstReadFrames,
      changes,
      goals: s.editor.interfaceGoals,
      toolkit: clean('toolkit', c.toolkit),
    }
  }
  const { uiReading } = require('./contracts')
  const keys = Object.keys(candidates)
  const packet = {
    instructions:
      guide({ ui: true }, 'critic') +
      ' Write the review in English. This is an isolated retrospective. For missing goals infer the most plausible action. Report missing evidence honestly. No author identities or verdicts.',
    tools: { directory: path.resolve(__dirname, '..') },
    data: { brief: s.brief, mobile: s.game.mobile, candidates },
    schema: {
      type: 'object',
      properties: Object.fromEntries(keys.map((k) => [k, uiReading])),
      required: keys,
      additionalProperties: false,
    },
  }
  const file = path.resolve(out, 'packet.json')
  write(file, packet)
  return { file }
}
module.exports = {
  select,
  guide,
  sources,
  stateProof,
  blind,
  objections,
  audit,
}
