const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function tagIndex(payload) {
  const context = vm.createContext({ payload });
  const code = fs.readFileSync(path.join(__dirname, '../frontend/tags.js'), 'utf8');
  return vm.runInContext(code + '\n catalogTags.install(payload); catalogTags;', context);
}

test('provider IDs and previous names still resolve after a translation changes', () => {
  const payload = {
    ehtags: [{ k: 'ponytail', v: '单马尾' }],
    dlsite: [{ id: '173', ja: 'ポニーテール', en: 'Ponytail', zh: '马尾辫' }],
    vndb: [{ id: 'g2063', en: 'Background Voices', zh: '背景音效', aliases: ['Background Moans'] }]
  };
  const index = tagIndex(payload);
  const ja = index.describe('ポニーテール', 'dlsite', 'zh-CN');
  assert.equal(ja.label, '马尾辫');
  assert.equal(index.describe('ponytail(42)', 'ggbases', 'zh-CN').key, ja.key);
  const oldName = index.describe('Background Moans', 'vndb', 'zh-CN');
  const id = index.describe('A previous catalogue name', 'vndb', 'en', 'g2063');
  assert.equal(oldName.key, 'vndb:g2063');
  assert.equal(oldName.key, id.key);
  assert.equal(oldName.label, '背景音效');
  assert.equal(id.label, 'Background Voices');
  assert.equal(index.matches(id.key, 'background moans'), true);
  assert.equal(index.describe('Unmapped label', 'vndb', 'zh-CN').label, 'Unmapped label');
  index.install({ ...payload, vndb: [{ ...payload.vndb[0], zh: '新译名' }] });
  assert.equal(index.describe('Background Moans', 'vndb', 'zh-CN').key, oldName.key);
  assert.equal(index.describe('Background Moans', 'vndb', 'zh-CN').label, '新译名');
});

test('DLsite uses the verified English label when the English list shows Japanese', () => {
  const { addDLsiteSupplement } = require('../backend/tag-translation-sources.cjs');
  const untranslated = { id: '661', en: '常識改変' };
  const rows = addDLsiteSupplement([untranslated]);
  assert.equal(rows.find(row => row.id === '661').en, 'Altered Sense of Normal');
  const index = tagIndex({ dlsite: rows });
  assert.equal(index.describe(untranslated.en, 'dlsite', 'en').label, 'Altered Sense of Normal');
  const localized = addDLsiteSupplement([{ ...untranslated, en: 'Altered Common Sense' }]);
  assert.equal(localized.find(row => row.id === '661').en, 'Altered Common Sense');
});

test('refresh retains the last valid cache per source and records renamed tags', async () => {
  const temp = fs.realpathSync(os.tmpdir());
  const directory = fs.mkdtempSync(path.join(temp, 'trove-dictionary-test-'));
  process.env.TROVE_DATA_DIR = directory;
  const sources = require('../backend/tag-translation-sources.cjs');
  const { tagTranslations } = require('../backend/tag-translations.cjs');
  const makeRows = (count, name) => Array.from({ length: count }, (_, i) => ({
    id: String(i + 1000), en: name + ' ' + i, zh: '译名 ' + i
  }));
  const originalDLsite = makeRows(110, 'Previous');
  const calls = {};
  const inputs = {
    ehtags: () => Array.from({ length: 120 }, (_, i) => ({ k: 'example ' + i, v: '翻译 ' + i })),
    vndbCommunity: () => makeRows(60, 'Community'),
    vndbProfile: () => makeRows(1100, 'Profile'),
    vndbSupplement: () => makeRows(155, 'Supplement'),
    dlsite: () => originalDLsite,
    steam: () => makeRows(110, 'Steam')
  };
  for (const key of Object.keys(inputs)) sources[key] = async () => {
    calls[key] = (calls[key] || 0) + 1;
    return inputs[key]();
  };
  try {
    const first = await tagTranslations();
    assert.deepEqual(first.unavailable, []);
    assert.equal(first.dlsite.find(row => row.id === '1000').en, 'Previous 0');
    await tagTranslations();
    assert.ok(Object.values(calls).every(count => count === 1));
    inputs.steam = () => [];
    inputs.ehtags = () => { throw Error('Offline'); };
    inputs.dlsite = () => makeRows(110, 'Current');
    const refreshed = await tagTranslations(true);
    assert.deepEqual(refreshed.unavailable, ['E-Hentai / ExHentai', 'Steam']);
    assert.deepEqual(refreshed.steam, first.steam);
    assert.deepEqual(refreshed.ehtags, first.ehtags);
    const updated = refreshed.dlsite.find(row => row.id === '1000');
    assert.equal(updated.en, 'Current 0');
    assert.deepEqual(updated.aliases, ['Previous 0']);
    const cached = await tagTranslations(false, true);
    assert.deepEqual(cached.dlsite, refreshed.dlsite);
    assert.ok(Object.values(calls).every(count => count === 2));

    const expired = path.join(directory, 'tag-dictionary-v1-dlsite.json');
    const data = JSON.parse(fs.readFileSync(expired, 'utf8'));
    data.checkedAt = Date.now() - 8 * 24 * 60 * 60 * 1000;
    fs.writeFileSync(expired, JSON.stringify(data));
    await tagTranslations();
    assert.equal(calls.dlsite, 3);
    assert.equal(calls.steam, 2);
  } finally {
    assert.equal(path.dirname(fs.realpathSync(directory)), temp);
    assert.match(path.basename(directory), /^trove-dictionary-test-/u);
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
