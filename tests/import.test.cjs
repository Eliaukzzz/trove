const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'trove-import-'));
const incoming = path.join(fixture, 'incoming');
const root = path.join(fixture, 'library');
const data = path.join(fixture, 'data');
fs.mkdirSync(root);
process.env.TROVE_LIBRARY_ROOT = root;
process.env.TROVE_DATA_DIR = data;

const { createService } = require('../backend/service.cjs');
const { Library, full, imports, inventory } = require('../backend/library.cjs');
const { accept, plan } = require('../backend/intake.cjs');

function game(folder, marker) {
  fs.mkdirSync(path.join(folder, 'save'), { recursive: true });
  fs.writeFileSync(path.join(folder, 'Game.exe'), marker);
  fs.writeFileSync(path.join(folder, 'save', 'save.data'), marker);
  return folder;
}

function decision(row, choice) {
  return { key: row.identity || row.folder, matches: row.matches.map(match => match.id), choice };
}

test('quick import moves selected games and asks what to do with other versions', async () => {
  const library = new Library();
  const service = createService({}, () => {});
  const preview = folders => service.call('preview', [folders, 'game', 'RPG', false]);
  const commit = (folders, choices) => service.call('import', [folders, 'game', 'RPG', false, choices]);

  const first = game(path.join(incoming, '[Sample] Alpha Quest v1.0'), 'first');
  const [alpha] = await preview([first]);
  assert.match(alpha.destination, /^Games\/RPG\//u);
  const imported = await commit([first], [decision(alpha)]);
  assert.equal(imported.added.length, 1);
  const one = imported.added[0];
  assert.equal(fs.existsSync(first), false);
  assert.equal(fs.readFileSync(full(one.launch), 'utf8'), 'first');
  assert.equal(fs.readFileSync(path.join(full(one.folder), 'save', 'save.data'), 'utf8'), 'first');
  assert.equal(library.preview(inventory()).find(row => row.folder === one.folder).existingId, one.id);
  library.write({ ...library.get(one.id), favorite: true, launches: 2, lastLaunch: '2026-01-01T00:00:00.000Z' });

  const second = game(path.join(incoming, 'Alpha Quest v2.0'), 'second');
  const [beta] = await preview([second]);
  assert.deepEqual(beta.matches.map(row => [row.id, row.version]), [[one.id, '1.0']]);
  const undecided = await commit([second], [decision(beta)]);
  assert.equal(undecided.failed.length, 1);
  assert.ok(fs.existsSync(second));
  const keepOld = await commit([second], [decision(beta, 'old')]);
  assert.equal(keepOld.skipped, 1);
  assert.ok(fs.existsSync(second));
  assert.equal(library.list().length, 1);

  const both = await commit([second], [decision(beta, 'both')]);
  assert.equal(both.added.length, 1);
  assert.equal(library.list().length, 2);
  assert.equal(fs.readFileSync(full(both.added[0].launch), 'utf8'), 'second');
  assert.equal(fs.existsSync(second), false);

  const third = game(path.join(incoming, 'Alpha Quest v3.0'), 'third');
  const [gamma] = await preview([third]);
  assert.equal(gamma.matches.length, 2);
  const newest = await commit([third], [decision(gamma, 'new')]);
  assert.deepEqual(newest.failed, []);
  assert.deepEqual(newest.warnings, []);
  assert.equal(newest.backups.length, 2);
  assert.equal(library.list().length, 1);
  assert.equal(newest.added[0].favorite, true);
  assert.equal(newest.added[0].launches, 2);
  assert.equal(fs.readFileSync(full(newest.added[0].launch), 'utf8'), 'third');
  assert.ok(newest.backups.every(folder => fs.existsSync(path.join(full(folder), 'save', 'save.data'))));
  assert.equal(fs.existsSync(third), false);
  assert.deepEqual(await service.call('rescan', []), { added: 0, ignored: 0 });
  library.db.close();
});

test('managed file selection and rollback do not move unrelated files', async () => {
  const library = new Library(path.join(fixture, 'secondary'));
  const parent = game(path.join(incoming, 'Beta Adventure'), 'game');
  const unrelated = path.join(parent, 'unrelated.txt');
  const archive = path.join(parent, 'Only this.zip');
  fs.writeFileSync(unrelated, 'unrelated');
  fs.writeFileSync(archive, 'archive');
  const [launch] = plan(library, imports([path.join(parent, 'Game.exe')], 'game', 'ADV', false), true);
  assert.equal(launch.needsFolder, true);
  const occupied = path.join(root, 'Games', 'ADV', 'Only this');
  fs.mkdirSync(occupied, { recursive: true });
  fs.writeFileSync(path.join(occupied, 'marker.txt'), 'existing files');
  const [loose] = imports([archive], 'game', 'ADV', false);
  const selected = plan(library, [loose], true)[0];
  const result = await accept(library, loose, decision(selected), true);
  assert.equal(fs.existsSync(archive), false);
  assert.ok(fs.existsSync(unrelated));
  assert.match(result.added.folder, /Only this \(2\)$/u);
  assert.equal(fs.readFileSync(path.join(occupied, 'marker.txt'), 'utf8'), 'existing files');
  assert.ok(fs.existsSync(path.join(full(result.added.folder), 'Only this.zip')));
  assert.equal(library.preview(inventory()).find(item => item.folder === result.added.folder).existingId, result.added.id);

  const broken = game(path.join(incoming, 'Gamma Adventure'), 'retry');
  const [row] = imports([broken], 'game', 'ADV', false);
  const [trial] = plan(library, [row], true);
  const add = library.addItem;
  library.addItem = () => { throw Error('test insert failure'); };
  await assert.rejects(accept(library, row, decision(trial), true), /test insert failure/);
  library.addItem = add;
  assert.ok(fs.existsSync(path.join(broken, 'Game.exe')));
  assert.equal(fs.existsSync(full(trial.destination)), false);
  assert.equal(library.list().length, 1);

  const [original] = imports([path.join(parent, 'Game.exe')], 'game', 'ADV', false);
  const [atOriginal] = plan(library, [original], false);
  const linked = await accept(library, original, decision(atOriginal), false);
  assert.equal(full(linked.added.launch), path.join(parent, 'Game.exe'));
  assert.ok(fs.existsSync(unrelated));
  library.db.close();
});
