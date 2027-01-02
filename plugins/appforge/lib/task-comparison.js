// A shared task can have several excellent, familiar treatments. Reviewers
// compare the visible evidence and never grade the amount of novelty.
const { assert } = require('./files')
const { record, list, text, norm, publicPage } = require('./commission')

function fields(edition, board = false) {
  if (!(edition >= 3)) return {}
  return {
    peers: {
      ...list(
        record({
          sourceId: text,
          ...(board ? { surface: { enum: ['board', 'uses', 'before', 'after'] } } : {}),
          result: { enum: ['meets', 'behind', 'unverified'] },
          evidence: { ...text, maxLength: 320 },
          ...(edition >= 4 ? { visual: { ...text, maxLength: 300 } } : {}),
        }),
        2,
      ),
      maxItems: 2,
    },
    ...(board ? { optics: { ...text, maxLength: 320 } } : {}),
  }
}

// Compare like roles. A single hero CTA, an action in a form, a native
// button or a useful repeated control in a workspace is not an extra
// navigation caption nested inside an already linked photo and title.
function navigation(peer, features, brief = '', context = {}) {
  const ui = peer?.appearance,
    link = features?.navigation || {}
  if (!ui) return []
  const findings = []
  const { requestedLinkButtons, preference } = require('./design-review')
  const requested = requestedLinkButtons(brief)
  // Only enforce a combined departure from the same measured source. A
  // separate colour reference, brand requirement or isolated accent is fine.
  const cue = features?.opening
  const target = context.styleTarget
  if (
    cue &&
    publicPage(peer.arrival) &&
    target?.source &&
    target.source === peer.sourceId &&
    context.referenceMode !== 'identity' &&
    !requested &&
    ui.filled === 'none' &&
    preference('inspect-opening-colours', brief) !== true &&
    (cue.count >= 3 || (cue.split && cue.fill && cue.count >= 2))
  ) {
    const paper = target.colors.find((c) => /^(?:ground|background|paper|фон)$/iu.test(c.role.trim()))
    const source = paper?.measured || paper?.sampled
    if (source && /^#(?:F[8-F]){3}$/i.test(source))
      findings.push({
        surface: 'board',
        code: 'reference-action-colour',
        blocking: true,
        evidence:
          peer.sourceId +
          ' ground ' +
          source +
          ', no filled navigation. Check ' +
          cue.ground +
          ' with ' +
          cue.colour +
          ' ' +
          cue.label +
          ' ×' +
          cue.count +
          '. Compare the main surface and frequency of emphasis with the source, including where it stays neutral.',
      })
  }
  for (const key of ['outlined', 'filled']) {
    const row = link[key]
    if (!row || ui[key] === 'repeated' || (row.count === 1 && ui[key] === 'one')) continue
    const excess = row.redundant >= 2 && ui[key] === 'none'
    findings.push({
      surface: 'board',
      code: 'reference-' + key + '-links',
      evidence:
        peer.sourceId + ' ' + key + ' navigation ' + ui[key] + ', candidate ' + row.count + ' ' + row.example,
      blocking: !!(excess && !requested && publicPage(peer.arrival)),
    })
  }
  return findings
}
// Check the composition source the user actually selected. A secondary
// comparison may legitimately present the same action very differently.
function reference(context) {
  const sourceId = context?.compositionPeerId || context?.selectedBrand?.decisions?.composition?.sourceId
  const tests = context?.peerTests || context?.field?.peerTests
  return sourceId && tests?.find((peer) => peer.sourceId === sourceId)
}
function review(tests, results, pass, scope) {
  assert(tests?.length === 2 && results?.length === 2, 'Compare with both direct products for ' + scope)
  const remaining = new Set(tests.map((t) => t.sourceId))
  const seen = new Set()
  for (const r of results) {
    assert(remaining.delete(r.sourceId), 'Use each assigned comparison once for ' + scope + ': ' + r.sourceId)
    const evidence = norm(r.evidence)
    assert(
      evidence && !seen.has(evidence) && !tests.some((t) => [t.cue, t.check].map(norm).includes(evidence)),
      'Describe separate observed results in the actual work for ' + scope,
    )
    seen.add(evidence)
    if (r.visual !== undefined) {
      const look = norm(r.visual),
        assigned = tests.find((t) => t.sourceId === r.sourceId)
      const quoted = [
        assigned.cue,
        assigned.check,
        assigned.appearance?.layout,
        assigned.appearance?.navigation,
      ]
        .filter(Boolean)
        .map(norm)
      assert(
        look && !seen.has(look) && !quoted.includes(look),
        'Compare the rendered appearance independently of task success for ' + scope,
      )
      seen.add(look)
    }
    assert(
      !pass || r.result === 'meets',
      'Fix or verify the comparison with ' + r.sourceId + ' before accepting ' + scope,
    )
  }
}

function check(role, tests, d) {
  if (role === 'curator') {
    for (const [slot, f] of Object.entries(d.fidelity)) {
      const revise = d.revisions.some((r) => r.slot === slot)
      review(tests, f.peers, !revise, slot)
      const evidence = new Set()
      for (const { beyond } of tests) {
        if (!beyond) continue
        const seen = norm(f.continuation?.[beyond.target] || '')
        assert(
          seen &&
            !evidence.has(seen) &&
            ![beyond.observed, beyond.question, beyond.content].map(norm).includes(seen),
          'Describe what the visitor actually found at ' + beyond.target + ' in ' + slot,
        )
        evidence.add(seen)
      }
      if (f.visit) {
        assert(
          norm(f.visit.desktop) !== norm(f.visit.phone),
          'Report separate visitor observations at both sizes for ' + slot,
        )
        assert(
          revise || f.visit.result === 'meets',
          'Test the working first visit on desktop and phone, or return it for repair: ' + slot,
        )
      }
      assert(
        revise || (f.grounded && f.verdict === 'match' && !f.unresolved.length),
        'Return unresolved defects for revision: ' + slot,
      )
    }
  } else if (role === 'critic') {
    const pass = d.decision === 'pass'
    review(tests, d.peers, pass, role)
    assert(
      !pass || (d.leagueParity === 'matches-or-exceeds' && d.kitFidelity === 'faithful'),
      'Use revise to resolve the remaining screen or kit gaps before passing the screen',
    )
  } else if (role === 'art') review(tests, d.peers, d.verdict === 'accept', role)
}
// Preserve the two comparisons through private delivery. A renamed or
// missing crop must not leave the reader a broken link or a different test.
function handoff(s) {
  const path = require('node:path')
  const fs = require('node:fs')
  const { read, inside } = require('./files')
  const dir = path.dirname(s.portfolioIndex)
  const tests = s.field.peerTests
  const archive = read(path.join(dir, 'mood-board.json')).peerTests
  const record = s.curator.fidelity[s.selectedKitId.replace('kit-', 'brand-')]
  const reports = { board: record.peers, screen: s.criticReview.peers }
  if (s.scope === 'product') reports.release = s.reviews.art.peers
  for (const [role, rows] of Object.entries(reports)) review(tests, rows, true, role)
  return tests.map((t) => {
    const ref = archive.find((r) => r.sourceId === t.sourceId)
    assert(
      ref && ref.check === t.check && fs.readFileSync(t.crop).equals(fs.readFileSync(inside(dir, ref.crop))),
      'Restore the reviewed evidence for ' + t.sourceId,
    )
    return {
      sourceId: t.sourceId,
      check: t.check,
      crop: 'portfolio/' + ref.crop,
      ...(record.peers.some((r) => r.visual)
        ? {
            visual: Object.fromEntries(
              Object.entries(reports).map(([role, rows]) => [
                role,
                rows.find((r) => r.sourceId === t.sourceId).visual,
              ]),
            ),
          }
        : {}),
      ...Object.fromEntries(
        Object.entries(reports).map(([role, rows]) => [
          role,
          rows.find((r) => r.sourceId === t.sourceId).evidence,
        ]),
      ),
    }
  })
}
module.exports = { fields, check, handoff, navigation, reference }
