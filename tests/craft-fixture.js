const { axes } = require('../plugins/appforge/lib/craft')

const web = [0xffffff, 0x0f172a, 0xf3f5fc, 0x1d4ed8, 0xff7a00]
const game = [0xf5ecdf, 0x1d2538, 0xc8553d, 0xf4d58d, 0x3b8a6e]

function paint(im, isGame = false) {
  const values = isGame ? game : web
  for (const y of [10, 30]) {
    for (let i = 0; i < values.length; i++) {
      for (let x = 10 + i * 5; x < 15 + i * 5; x++)
        im.data.writeUInt32BE(values[i] * 256 + 255, 4 * (im.width * y + x))
    }
  }
}

function review(isGame = false) {
  const sources = isGame ? 'g01 and g02' : 'insp-01 and insp-02'
  return Object.fromEntries(
    axes(isGame).map((key) => [
      key,
      {
        status: 'keep',
        evidence: key + ' fixture on narrow and wide layouts using ' + sources,
      },
    ]),
  )
}

const pairs = ['screen', 'mobile'].flatMap((view) =>
  [10, 30].map((y) => ({
    view,
    label: 'Label ' + y,
    kind: 'text',
    region: [10, y, 10, 1],
    foreground: 'ink',
    background: 'ground',
  })),
)
module.exports = { paint, review, pairs }
