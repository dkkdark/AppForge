// Select a few falsifiable checks in the language of the worker contract.
// No templates or points for specific visual choices.
const challenges = {
  arrival:
    'Inspect the first scroll boundary. Can someone new name the offer, the work involved, who it suits and the next step? Check what becomes clearer after opening one specific item and returning.',
  object:
    'Look for a stable landmark through the close-up and the narrow crop. Does the photo show the promised process, scale, maker and attachment, including the point of contact? A different object cannot pass for another view of this one.',
  words:
    'Read one path aloud. Distinguish public copy from image description, production notes and empty paraphrases. Add useful knowledge or cut the line. Compare a long local word, digits and a fallback glyph at working size.',
  reading:
    'Read a passage at working size, enlarge it, interrupt, rotate the phone and return to the exact word. Check where the page looks finished too early and which adjacent parts need to remain comparable.',
  calendar:
    'Change the day after choosing a time. Inspect the new availability and clear stale dependent values. Test no opening, the last slot and the difference between requesting and receiving confirmation.',
  file: 'Change one non-default input. Compare preview, units, rounding and filename with the actual output. Exercise failure, correction and a second export without resetting the original choices.',
  catalog:
    'Swap in the second item with a different scale or a long label. Try one item and an empty collection. Preserve selection, comparison and return position.',
  data: 'Recompute a single result, change a filter and inspect a zero or outlier. Check units, scale, grouping and what remains true when the source is missing.',
  game: 'Read one ordinary moment without captions. Locate force, contact, hazard and goal. Check the same input on a later level, pause at contact and a fast retry. Verify feedback with sound off and colour reduced.',
  return:
    'Start in the middle, take a wrong turn and come back. Locate the exact object, input and focus that should survive. Check a delayed result and duplicate activation.',
  sequence:
    'Compare the first and hardest state with name and hue hidden. What visitor decision changes? A swap of photo, adjectives or decorative layer is insufficient. Verify the turn at actual scale.',
}

function select(role, discovery, study, brief = '') {
  if (
    !discovery ||
    !['brand', 'curator', 'kit', 'compose', 'critic', 'build', 'technical', 'art'].includes(role)
  )
    return []
  const sketch = ['brand', 'curator'].includes(role)
  if (discovery.medium === 'game' || discovery.gameSpec)
    return [challenges.game, sketch ? challenges.sequence : challenges.return]
  if (discovery.baseline?.arrival === 'introduction')
    return [
      challenges.arrival,
      sketch
        ? discovery.visualEvidence === 'documentary'
          ? challenges.object
          : challenges.words
        : challenges.return,
    ]
  const flows = [...(discovery.coreFlows || []), ...(discovery.journeys || []).map((j) => j.goal)].join('\n')
  // An actual verb in a goal is stronger evidence than the product category.
  // Never propose a calendar for a book cover or an export for sprint metrics.
  const text = [flows, discovery.purpose, brief].filter(Boolean).join('\n')
  const specific = []
  const physical = discovery.visualEvidence === 'documentary' || study?.medium === 'photo'
  if (physical && (sketch || role === 'art' || role === 'kit')) specific.push('object')
  const readingOnly = !!discovery.journeys?.length && discovery.journeys.every((j) => j.mode === 'reading')
  const routes = {
    reading:
      /(?<!\p{L})(?:свер(?:ять|ка|ки|ить)|разночт|письм|редакци|чита(?:ть|тел)|\b(?:reading|reader|manuscript|e-?book)s?\b)/iu,
    file: /(?<!\p{L})(?:экспорт|скача|выгруз|техзадан|распечата|\b(?:downloads?|export(?:ing|s)?|print)\b)/iu,
    calendar:
      /(?<!\p{L})(?:запис(?:аться|ат[ьи]|[ьаи]\s+на)|брониров|заброниров|бронь(?!\p{L})|расписани|дат[ауеы](?!\p{L})|\b(?:schedule[ds]?|scheduling|book\s+(?:a|an|the|my|your)\s+|bookings?|reserv(?:e|ation)s?|calendars?)\b)/iu,
    data: /(?<!\p{L})(?:график|аналитик|дашборд|отч[её]т|статистик|метрик|\b(?:charts?|forecasts?|analytics|dashboards?|statistics?|metrics?)\b)/iu,
    catalog:
      /(?<!\p{L})(?:каталог|товар|портфолио|галере|\b(?:marketplace|catalog(?:ue)?s?|gallery|galleries|portfolios?)\b)/iu,
  }
  if (readingOnly) specific.push('reading')
  for (const context of [flows, text])
    for (const [k, pattern] of Object.entries(routes))
      if (pattern.test(context) && !specific.includes(k)) specific.push(k)
  const fallback = sketch ? 'words' : role === 'art' ? 'sequence' : 'return'
  // Before approval, pose a visible risk to the studies. Runtime tests belong to production.
  if (physical && !specific.length) specific.push('object')
  const tests = sketch ? specific.filter((k) => !['file', 'calendar'].includes(k)) : specific
  return [...new Set([tests[0], fallback, tests[1], sketch ? 'sequence' : 'words'].filter(Boolean))]
    .slice(0, 2)
    .map((k) => challenges[k])
}

// A correction gets at most one relevant passage. The ordinary task
// and all successful reviews pay no cost for the extended field guide.
const topics = [
  [
    'Composition',
    /стрел|подч[её]ркив|луп[ауые]|приблиз|карусел|композиц|кадрирован|layout|arrow|underlin|zoom|carousel|hierarchy/i,
  ],
  ['Play', /уровн|уровен|парус|игров|столкнов|ман[её]вр|gameplay|collision|physics|level\b|player/i],
  ['Mark', /логотип|эмблем|знак|надпис|wordmark|lockup|logo|emblem|signature/i],
  ['Type', /шрифт|букв|начерт|перенос|курсив|типограф|интерлин|glyph|typeface|typograph|font|lettering/i],
  ['Photographs', /фото|сним|контакт|соединен|фактур|освещен|блик|photo|texture|grip|material|lighting/i],
  ['Sources', /источник|заимств|скопир|референс|цитир|подраж|borrow|source|reference|imitat|derivative/i],
  ['Data', /стоимост|дат[ауые]|цифр|цена|единиц|данн|отч[её]т|figure|time zone|metric|data|price|rounding/i],
  ['Motion', /анимац|переходы|движен|мига|клавиатур|motion|animation|keyboard|orientation/i],
  ['Behaviour', /сохранил|возврат|ошиб|подтверж|кнопк|состояни|не работа|error|state|return|lost |button/i],
  ['Language', /заголов|пояснен|надпис|обращен|фраз|текст|подпис|подсказ|copy|caption|label|slogan|wording/i],
  [
    'Brief',
    /придуман|вымышл|одинаков|повтор|дежурн|шаблон|фиктив|клише|invented|made.up|default|generic|brief|reskin/i,
  ],
]
function repair(note) {
  if (!note) return ''
  const topic = topics.find(([, pattern]) => pattern.test(note))?.[0]
  if (!topic) return ''
  const source = require('node:path').join(__dirname, '../skills/appforge/diagnostics.md')
  const section = require('node:fs')
    .readFileSync(source, 'utf8')
    .split('\n## ')
    .find((text) => text.startsWith(topic + '\n'))
  if (!section) return ''
  return (
    '\nFor this repair use only the relevant check below. Keep the approved parts intact. No extra report.\n' +
    section.trim()
  )
}
// Only an independent second reading gets a genre-specific prompt. Keep
// unrequested visual recipes away from the makers and the first look.
const genres = [
  ['Swiss', /\bswiss\b|швейцарск/iu],
  [
    'Editorial',
    /\beditorial (?:style|layout|design|typography)\b|журнальн\p{L}* (?:сетк|стил|в[её]рст)|редакционн\p{L}* (?:стил|дизайн)/iu,
  ],
  ['Brutalist', /\b(?:neo[- ]?)?brutalis[tm]|брутализм/iu],
  ['Industrial', /\bindustrial (?:style|aesthetic|look)|индустриальн\p{L}* (?:стил|эстетик)/iu],
  ['Architectural', /\barchitectur(?:e|al)\b|архитектур/iu],
  ['Y2K', /\by2k\b|нулевых/iu],
  ['Minimalism', /\bminimalis[mt]|минимализ/iu],
  ['Retro', /\b(?:retro|vintage)\b|ретро|винтаж/iu],
]
function genre(brief = '') {
  const hits = genres.filter(([, re]) => re.test(brief))
  if (hits.length !== 1) return ''
  const table = require('node:fs').readFileSync(
    require('node:path').join(__dirname, '../skills/appforge/craft.md'),
    'utf8',
  )
  const row = table.split('\n').find((line) => line.startsWith('| ' + hits[0][0] + ' |'))
  if (!row) return ''
  const [, , devices, question] = row.split('|').map((v) => v.trim())
  return (
    '\nAfter your first look, check the combined effect of ' +
    devices +
    ' if present. ' +
    question +
    ' Preserve useful conventions. A single cue is inconclusive.'
  )
}
module.exports = { select, repair, genre }
