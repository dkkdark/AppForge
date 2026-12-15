const { assert, hash, png, inside } = require('./files')
const { objections } = require('./game-ui')
const { channel } = require('./games')
const number = (id) => Number(id.split('-')[1])
function medium(s, id) {
  if (s.game) return s.game.scenePreview ? '3D study' : 'Game artwork'
  const need = s.editor?.photography?.need
  if (need === 'required') return 'required'
  if (
    need === 'compare' &&
    (number(id) === 1 ||
      (number(id) > s.directions &&
        !Object.values(s.atlases).some((a) => a.photo)))
  )
    return 'photo study'
  return 'open'
}
function guide(s, role) {
  if (!s.preview) return ''
  let message = ''
  if (role === 'editor' && !s.game && s.atlases)
    message =
      'Leave form, type, color and imagery open across directions. Set photography.need to required for binding photographic content, compare when seeing a real person, place, collection, product, or completed work helps someone decide, unneeded for an abstract control or a conflicting brief. Compare is the normal case for postcards. Do not prescribe illustration to every artist.'
  if (role === 'research')
    message =
      'Seek sources with different treatments of the subject itself. Inspect a detail and a whole scene from each. Assign distinct practices to study, keeping solutions open. See skills/aesthetic-studio/practice.md.'
  if (['aesthetic', 'author', 'identity'].includes(role) && s.atlases) {
    message =
      'Use the relevant section of skills/aesthetic-studio/practice.md. Apply the study in the actual work. '
    if (role === 'aesthetic')
      message +=
        'In study cite one assigned capture ID as gameOrProductRef, an inspected technique page URL as method, and an inventory element ID. Use the independent artwork as the other visual source. ' +
        (s.game?.scenePreview
          ? 'Choose an actual store capture from your assigned games. Develop a suitable art style and model it in Blender. Carry the studied object into screen, secondary or mobile.'
          : 'Follow data.medium. For a photo study supply photo with file (private original licensed PNG), source URL or supplied:ID, rights and subject. A failed search needs photoGap with a checked source and concrete reason. Required means no substitute.')
    if (role === 'author')
      message +=
        'Use data.atlas.study and its element on a published view. For 3D use screen, mobile or secondary. Keep granted photo rights with editable media. Inspect the first screen with inspect-board before sending. If it reports a default combination, recompose. Only use intentionalDefault for evidence of a binding brief, brand or workflow constraint. '
  }
  if (s.preview === 'quick' && role === 'author')
    message +=
      'Static boards only. There are no pre-choice executable experiments. Name the controls in components so the chosen one can be tested after approval.'
  if (s.preview === 'quick' && role === 'maker')
    message =
      'Test only the selected proposal from data.approvedDesign. Use the exact key in its components for each web experiment. Preserve the approved appearance. Read the study from the selected atlas.'
  if (
    s.preview === 'quick' &&
    ['identity', 'aesthetic', 'author', 'editor'].includes(role)
  )
    message +=
      ' Keep one short observation per field. Reuse inspected sources and editable geometry. Do not prepare unrequested reports or extra states.'
  return message ? '\n' + message + '\n' : ''
}
const url = (v) => {
  try {
    return new URL(v).protocol === 'https:'
  } catch {
    return false
  }
}
function study(s, id, d, archive, source) {
  const item = d.study,
    assigned =
      s.field.investigations[number(id) - 1]?.sourceIds ||
      s.field.references.map((v) => v.id)
  assert(
    assigned.includes(item.gameOrProductRef),
    'Choose a capture from this investigation',
  )
  if (s.standard === 'web')
    assert(
      s.field.products.some((p) =>
        [p.entry, p.inside].includes(item.gameOrProductRef),
      ),
      'Study a compared product in this inquiry alongside the artwork',
    )
  assert(url(item.method), 'Inspect an HTTPS technique source')
  assert(
    Object.hasOwn(d.elements, item.element),
    'Tie the style to one inventoried object',
  )
  const key = s.game?.scenePreview ? 'silhouette' : 'spatialRule'
  assert(
    !Object.values(s.atlases).some(
      (a) =>
        a.study?.[key].trim().toLowerCase() === item[key].trim().toLowerCase(),
    ),
    'Investigate a distinct construction',
  )
  if (s.game?.scenePreview) {
    const original = s.field.references.find(
      (ref) => ref.id === item.gameOrProductRef,
    )
    assert(
      original && channel(original.source),
      'Choose an actual game capture from the assigned stores',
    )
    const rules = [
      item.silhouette,
      item.edges,
      item.lightAndSurface,
      item.detailBudget,
    ].map((x) => x.toLowerCase().trim())
    assert(
      new Set(rules).size === rules.length,
      'Specify different geometry, edge, surface and detail decisions',
    )
  }
  const mode = medium(s, id)
  assert(!d.photo || !d.photoGap, 'Resolve the photo study once')
  if (mode === 'required' || mode === 'photo study')
    assert(
      d.photo || (mode !== 'required' && d.photoGap),
      'Inspect a licensed photograph for this direction',
    )
  if (d.photoGap)
    assert(
      url(d.photoGap.source) || d.photoGap.source.startsWith('supplied:'),
      'Record the checked source and rights or access gap',
    )
  if (d.photo) {
    assert(
      !s.game?.scenePreview,
      'Keep photo references separate from procedural Blender assets',
    )
    const p = d.photo
    assert(
      url(p.source) || p.source.startsWith('supplied:'),
      'Identify the original photograph',
    )
    p.file = archive(p.file, 'photo.png', true)
    const digest = hash(png(p.file).data)
    assert(
      ![
        ...s.field.references.map((r) => r.image),
        inside(source, d.art.file),
        inside(source, d.web.file),
      ].some((f) => hash(png(f).data) === digest),
      'Do not republish research captures as photographs',
    )
  }
}
function verify(s, id, d) {
  const a = s.atlases[id],
    key = a?.study?.element
  if (!key) return
  const part = d.applications[key]
  assert(
    part && ['screen', 'mobile', 'secondary', 'toolkit'].includes(part.view),
    'Carry the studied object into a published drawing',
  )
  // The atlas trace already verifies and archives the exact region.
  if (s.game?.scenePreview)
    assert(
      part.view !== 'toolkit',
      'Show the studied 3D object in the actual game composition',
    )
  if (d.inspection.defaultCombination && !s.game) {
    assert(
      d.intentionalDefault,
      'Default visual combination detected. Change the task layout and treatment of the subject. Only justify intentionalDefault with a specific existing constraint.',
    )
    d.inspection.needsExceptionReview = true
  }
  if (a.photo) d.inspection.checkPhoto = true
  if (s.standard === 'web' && a.photo)
    d.inspection.photoMatch = require('./surface').photo(
      a.photo.file,
      d.photoUse,
      d.screen,
      d.mobile,
    )
  if (a.photoGap) d.inspection.photoUnavailable = true
}
function admit(s, d) {
  for (const [label, v] of Object.entries(d.admission)) {
    const issues = [...v.defects]
    if (s.game?.ui)
      issues.push(
        ...objections(
          v.interfaceRead,
          s.concepts[s.ballot[label]],
          s.game.mobile,
        ),
      )
    if (issues.length) {
      v.decision = 'revise'
      v.action = [...issues, v.action].join('\n')
    }
  }
}
module.exports = { medium, guide, study, verify, admit }
