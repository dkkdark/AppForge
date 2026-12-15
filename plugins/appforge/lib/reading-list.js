const { assert } = require('./files')
const entries = require('../skills/game-studio/reading-list.json')
function select(topic) {
  if (!topic) return entries
  const result = entries.filter(
    (item) =>
      item.topic === topic ||
      item.id === topic ||
      (topic === 'books' && item.kind === 'book'),
  )
  assert(
    result.length,
    'Use books, systems, levels, interface or an individual reading ID',
  )
  return result
}
function ids(topic) {
  return select(topic).map((item) => item.id)
}
function assigned(study) {
  return ['systems', 'levels'].map((topic) => {
    const item = entries.find((x) => x.topic === topic && x.id === study[topic])
    assert(item, 'Unknown ' + topic + ' exercise')
    return item
  })
}
function confirm(study, d) {
  const first = d.experiments[0].techniqueSources
  const p = d.play
  assert(
    p.gameSource === study.gameSource && p.levelSource === study.levelSource,
    'Test the selected game and level references',
  )
  for (const item of assigned(study))
    assert(
      first.includes(item.url),
      'Missing assigned reading in techniqueSources: ' + item.id,
    )
  assert(
    p.systemResult.trim() !== p.layoutResult.trim(),
    'Report distinct rule and layout observations',
  )
}
const prompts = {
  research:
    'Use reading-list systems and reading-list levels once. Choose one exercise ID per topic in each study. Inspect both linked English pages. Record the actual access in readingLimit. Connect one rule to one layout decision in prediction, with a specific failure case. Use levelSource for the most relevant level study, which may be the assigned chapter. Reuse shared readings across directions.',
  author:
    'Show the predicted decision in the play frame and its consequence. Use the assigned exercises as hypotheses only.',
  maker:
    'Test the selected study prediction. Retain gameSource and levelSource. Include both assigned reading URLs in the first techniqueSources. Give systemResult and layoutResult with observed states and the failure case. Distinguish inferred consequences from actual measurements.',
  plan: 'Include a repeatable counterexample for each progression rule and one layout boundary in the test plan.',
  build:
    'Replay the selected study after changing progression or geometry. Exercise defeat, return and duplicate claims when relevant.',
  experience:
    'Compare the observed choices before and after the change. Check recovery and an alternative route when applicable.',
  technical:
    'Verify that resource changes survive reload exactly once where applicable. Test camera and collision boundaries on the selected route.',
}
function guide(role, study) {
  if (!Object.hasOwn(prompts, role)) return ''
  const tips = study
    ? assigned(study)
        .map((x) => x.id + ' ' + x.url + ' ' + x.exercise)
        .join('\n')
    : ''
  return '\nSystems and levels. ' + prompts[role] + ' ' + tips + '\n'
}
module.exports = { select, ids, assigned, confirm, guide }
