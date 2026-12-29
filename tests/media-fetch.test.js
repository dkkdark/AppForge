const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const mediaFetch = require('../plugins/appforge/lib/media-fetch')

const FAKE_JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(6000, 0x33)])

test('media-search parses Wikimedia Commons image results and filters small assets', async () => {
  const mockFetcher = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      query: {
        pages: {
          1: {
            title: 'File:Sunlit_Stone_Bath.jpg',
            imageinfo: [{
              url: 'https://upload.test/full.jpg',
              thumburl: 'https://upload.test/1600px.jpg',
              width: 2400,
              height: 1600,
              mime: 'image/jpeg',
              descriptionurl: 'https://commons.wikimedia.org/wiki/File:Sunlit_Stone_Bath.jpg',
              extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' }, Artist: { value: 'Studio Arch' } },
            }],
          },
          2: {
            title: 'File:Tiny_Icon.png',
            imageinfo: [{ url: 'https://upload.test/tiny.png', width: 200, height: 200, mime: 'image/png' }],
          },
        },
      },
    }),
  })
  const res = await mediaFetch.searchWikimedia('bathroom architecture', { fetcher: mockFetcher })
  assert.equal(res.count, 1)
  assert.equal(res.images[0].title, 'Sunlit_Stone_Bath.jpg')
  assert.equal(res.images[0].license, 'CC BY-SA 4.0')
})

test('media-fetch validates image magic bytes, saves file locally, and writes MEDIA_MANIFEST.json', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-media-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const mockFetcher = async (url) => ({
    ok: true,
    status: 200,
    arrayBuffer: async () => (url.includes('bad') ? Buffer.from('not-an-image') : FAKE_JPG),
  })
  const out = path.join(dir, 'assets/hero.jpg')
  const res = await mediaFetch.fetchMedia('https://upload.test/hero.jpg', out, {
    credit: 'Studio Arch',
    license: 'CC BY-SA 4.0',
    fetcher: mockFetcher,
  })
  assert.equal(res.mime, 'image/jpeg')
  assert.ok(fs.existsSync(out))
  assert.ok(fs.existsSync(res.manifestFile))
  const manifest = JSON.parse(fs.readFileSync(res.manifestFile, 'utf8'))
  assert.equal(manifest.media[0].credit, 'Studio Arch')

  await assert.rejects(
    () => mediaFetch.fetchMedia('https://upload.test/bad.jpg', path.join(dir, 'bad.jpg'), { fetcher: mockFetcher }),
    /not a valid JPEG, PNG, or WebP/,
  )
})
