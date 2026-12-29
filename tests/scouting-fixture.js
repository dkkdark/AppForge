const fs = require('node:fs'),
  path = require('node:path')
const { PNG } = require('pngjs')
function fixture(dir, research) {
  const list = Array.from({ length: 20 }, (_, i) => {
    const image = 'field-' + i + '.png'
    const im = new PNG({ width: 320, height: 240 })
    for (let n = 0; n < im.data.length; n += 4)
      im.data.writeUInt32BE((n * 256 + i * 65536 + 255) >>> 0, n)
    fs.writeFileSync(path.join(dir, image), PNG.sync.write(im))
    const category = i < 4 ? 'direct' : i < 12 ? 'adjacent' : 'social'
    const social = [
      'https://layers.to/layers/creative-',
      'https://contra.com/p/port-',
      'https://www.behance.net/gallery/',
    ]
    return {
      id: 'field-' + i,
      title: 'Work ' + i,
      category,
      sector: i % 2 ? 'coaching' : 'marketing',
      image,
      creator: 'Designer ' + i,
      date: new Date().toISOString().slice(0, 10),
      url: i < 12 ? 'https://studio' + i + '.test' : social[i % 3] + (1000 + i),
      observation: 'Observed ' + i,
      transfer: 'Transfer ' + i,
      avoid: 'Limit ' + i,
    }
  })
  if (research)
    for (const [i, index] of [0, 4, 12, 13].entries()) {
      const item = list[index],
        e = research.evidence[i]
      item.id = e.id
      item.image = e.image
      if (i < 2) research.portfolio.sources[i].url = e.url = item.url
      else {
        item.url = e.url
        item.creator = e.observation.split('|')[0].trim()
      }
    }
  return list
}
module.exports = fixture
