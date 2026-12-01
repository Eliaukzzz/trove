const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'trove-title-'));
process.env.TROVE_LIBRARY_ROOT = data;
process.env.TROVE_DATA_DIR = data;
const { Library, displayTitle } = require('../backend/library.cjs');
const { createService } = require('../backend/service.cjs');
const { vndbNames, releaseNames, marketName } = require('../backend/title-names.cjs');
const { collectLocalizedTitles } = require('../backend/title-sources.cjs');

test('catalog titles display independently of the saved import name', async () => {
  const library = new Library();
  const service = createService({}, () => {});
  const [game, unsourced, tool] = library.add([
    { kind: 'game', category: 'ADV', title: 'Package title', folder: 'Package folder' },
    { kind: 'game', category: 'ADV', title: 'Unmatched title', folder: 'Unmatched folder' },
    { kind: 'tool', category: 'Utilities', title: 'My tool', folder: 'Tool folder' }
  ]).added;
  library.write({ ...game, metadata: { title: '  Official title  ' } });
  library.write({ ...tool, metadata: { title: 'Tool source title' } });
  const names = async () => (await service.call('state', [])).items.map(row => [row.title, row.displayTitle]);
  assert.deepEqual(await names(), [
    ['Package title', 'Official title'], [unsourced.title, unsourced.title], [tool.title, tool.title]
  ]);

  const edited = library.edit(game.id, { title: 'Official title', notes: 'Keep my note' });
  assert.equal(edited.title, 'Package title');
  assert.equal(edited.folder, game.folder);
  assert.ok(!edited.overrides?.includes('title'));

  const renamed = library.edit(game.id, { title: 'My chosen title' });
  library.write({ ...renamed, metadata: { title: 'Updated scraped title' } });
  assert.equal(displayTitle(library.get(game.id)), 'My chosen title');
  const reset = library.edit(game.id, { title: 'Updated scraped title' });
  assert.ok(!reset.overrides?.includes('title'));
  assert.equal(displayTitle(reset), 'Updated scraped title');
  library.db.close();
});

test('Japanese romanization stays a search name when localized game titles are absent', () => {
  const names = vndbNames({
    title: 'Mizuiro no Tegami', alttitle: '水色の手紙', olang: 'ja',
    titles: [{ lang: 'ja', title: '水色の手紙', latin: 'Mizuiro no Tegami', main: true }]
  });
  const game = { kind: 'game', title: 'Folder label', metadata: {
    source: 'VNDB', title: 'Mizuiro no Tegami', aliases: ['Mizuiro no Tegami', '水色の手紙'], localizedTitles: names
  } };
  assert.deepEqual(names, { ja: '水色の手紙', original: '水色の手紙' });
  assert.equal(displayTitle(game, 'en'), '水色の手紙');
  assert.equal(displayTitle(game, 'zh-CN'), '水色の手紙');
  assert.equal(displayTitle({ ...game, metadata: { ...game.metadata, localizedTitles: null } }, 'zh-CN'), '水色の手紙');
  const localized = { ...game, metadata: { ...game.metadata, localizedTitles: {
    ...names, en: 'Blue Letter', 'zh-TW': '水藍色的信', 'zh-CN': '水蓝色的信'
  } } };
  assert.equal(displayTitle(localized, 'zh-CN'), '水蓝色的信');
  assert.equal(displayTitle(localized, 'en'), 'Blue Letter');
  delete localized.metadata.localizedTitles['zh-CN'];
  assert.equal(displayTitle(localized, 'zh-CN'), '水藍色的信');
  assert.equal(marketName('水色の手紙', 'en', '水色の手紙'), '');
  assert.equal(marketName('水色の手紙', 'zh-CN', '水色の手紙'), '');
});

test('translated release names are tied to complete releases of one work', () => {
  const work = { original: '水色の手紙' };
  const original = new Map([['v1', work]]);
  const release = { vns: [{ id: 'v1', rtype: 'complete' }], official: true, patch: false, released: '2025' };
  const names = releaseNames([
    { ...release, languages: [{ lang: 'en', title: 'A Blue Letter' }] },
    { ...release, languages: [{ lang: 'zh-Hans', title: '机器翻译的信', mtl: true }] },
    { ...release, patch: true, languages: [{ lang: 'zh-Hans', title: '水色的信汉化补丁' }] },
    { ...release, vns: [{ id: 'v1', rtype: 'trial' }], languages: [{ lang: 'zh-Hans', title: '体验译名' }] },
    { ...release, languages: [{ lang: 'zh-Hant', title: '淡藍色的信' }] }
  ], original);
  assert.deepEqual(names.get('v1'), { en: 'A Blue Letter', 'zh-TW': '淡藍色的信' });
});

test('a catalog entry matched to a VNDB edition keeps the edition title', async () => {
  const items = [{ id: 'bundle', metadata: { source: 'VNDB', ref: 'r2' } }];
  const result = await collectLocalizedTitles(items, async (url, { body }) => {
    assert.match(url, /\/release$/);
    assert.deepEqual(JSON.parse(body).filters, ['id', '=', 'r2']);
    return { json: async () => ({ results: [{
      id: 'r2', title: 'Haru Shu', alttitle: '春の全集',
      languages: [
        { lang: 'ja', title: '春の全集', main: true },
        { lang: 'en', title: 'Spring Collection', mtl: true }
      ]
    }] }) };
  });
  assert.deepEqual(result.unavailable, []);
  assert.deepEqual(result.records.get('bundle'), { original: '春の全集', ja: '春の全集' });
});
