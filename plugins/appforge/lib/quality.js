const { assert } = require('./files')
const surface = require('./surface')

function context(s, role, id, data, concept) {
  if (!s.standard) return
  if (s.standard === 'game') {
    if (s.editor?.gameArc && !['jury', 'critic'].includes(role)) {
      data.gameArc = s.editor.gameArc
      data.releasePlan = s.editor.releasePlan
    }
    if (['plan', 'build', 'experience', 'technical'].includes(role))
      data.progressionKeys = require('./progression').moments
    return
  }
  if (role === 'aesthetic') {
    const offset = Number(id.split('-')[1]) - 1
    data.studyPrompt = [
      'Start from an actual specimen, place, work or record. Inspect the large crop and its smallest identifying detail. Let it set the rhythm.',
      'Start from a consequential action and a different craft. Study the physical transformation or professional tool at the moment it changes state.',
      'Start from the temporal sequence. Study an existing collection, narrative or performance and test changing scale or order.',
    ][offset % 3]
  }
  if ((concept || ['aesthetic', 'author'].includes(role)) && s.editor) {
    const active =
      s.editor.needs.find((n) => n.id === s.editor.transfers?.function.need) ||
      s.editor.needs.find((n) => n.decision === 'include')
    if (active) data.sharedTask = { id: active.id, question: active.question }
  }
}
function guide(s, role, concept) {
  if (!s.standard) return ''
  if (s.standard === 'game') return require('./progression').guide(role)
  if (role === 'jury' && !concept) return ''
  const text = {
    editor:
      "Use the function transfer's included need as the common task. Classify authored product content as artifact. Reserve sample disclosure for potentially misleading claims. Decide whether seeing real material helps.",
    aesthetic:
      'Use data.studyPrompt and data.sharedTask. Develop the actual subject first. Read skills/aesthetic-studio/material.md.',
    author:
      'Integrate the shared task in contentViews on both widths. See skills/aesthetic-studio/material.md. When atlas.photo exists supply photoUse for screen and mobile. Each source and page box encloses matching content after the crop.',
    jury: 'Read skills/aesthetic-studio/material.md. Inspect the SAME decision via data.sharedTask and sequence at both widths. Record construction for each label from the images, including reused treatments despite different tasks. A muted recolor or moving the same illustration to another column does not qualify.',
    build:
      'Retain the reviewed subject, framing, controls and interaction detail through runtime states. Do not surface review captions inside the product.',
    art: 'Inspect the live subject at two sizes. Flag generic replacements, placeholder illustration, lifted review copy or loss of the approved interaction.',
  }[role]
  return text ? '\n' + text + '\n' : ''
}

function diagnose(s, links, row) {
  if (s.standard !== 'web') return
  const a = s.concepts[links[row.a]].inspection,
    b = s.concepts[links[row.b]].inspection
  row.surface = surface.compare(a.surface, b.surface)
  if (row.surface.investigate) row.investigate = true
}

function review(s, d) {
  if (s.standard !== 'web') return
  for (const [label, c] of Object.entries(d.construction)) {
    const v = d.admission[label]
    const defects = []
    if (!c.recognizable)
      defects.push(
        'Rebuild around an identifying subject detail and an operation that survives removal of the brand.',
      )
    if (!c.materialHolds)
      defects.push(
        'Replace generic fill art or unsupported material with a subject-specific source and an intentional crop.',
      )
    if (!c.productCopy)
      defects.push(
        'Remove review captions and placeholder copy. Preserve any necessary factual disclosure next to its claim.',
      )
    if (!c.sharedTaskVisible)
      defects.push('Show the shared decision in context at both sizes.')
    if (defects.length) {
      v.decision = 'revise'
      v.repairStage =
        !c.materialHolds || !c.recognizable ? 'aesthetic' : 'author'
      v.action = [...defects, c.evidence, v.action].join(' ')
    }
  }
}

function collision(s, d) {
  if (s.standard !== 'web') return
  for (const row of s.similarity) {
    const a = d.construction[row.a],
      b = d.construction[row.b]
    const repeated = (fields) => fields.every((f) => a[f] === b[f])
    const sameGrammar = repeated(['medium', 'type', 'action', 'structure'])
    const repeatedDrawing =
      row.surface?.sharedFields &&
      a.medium === 'flat illustration' &&
      repeated(['medium', 'type', 'action'])
    if (!sameGrammar && !repeatedDrawing && !row.surface?.clustered) continue
    // A real design constraint can bind treatment but cannot justify identical workflows.
    const constraint = d.bindingQuote?.trim()
    if (
      constraint &&
      constraint.length >= 8 &&
      s.brief.includes(constraint) &&
      !repeated(['structure'])
    )
      continue
    return 'The comparison retained one surface treatment across different screens. Use a different medium or construction for the subject, different action anatomy and a distinct typographic hierarchy. Show the same decision. Do not solve this by changing colors or corners alone.'
  }
}

function validateArc(arc) {
  const values = Object.values(arc).map((x) => x.trim().toLowerCase())
  assert(
    new Set(values).size === values.length,
    'Distinguish learning, changed constraint, recovery, mastery and return',
  )
}
module.exports = { guide, context, diagnose, review, collision, validateArc }
