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

test('catalog titles display and sort independently of the saved import name', async () => {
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
