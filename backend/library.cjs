const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { titleForLocale } = require('./title-names.cjs');

const appDirectory = path.dirname(__dirname);
const root = path.resolve(process.env.TROVE_LIBRARY_ROOT || process.env.BUTTER_LIBRARY_ROOT || path.dirname(appDirectory));
const data = path.resolve(process.env.TROVE_DATA_DIR || process.env.BUTTER_DATA_DIR || path.join(appDirectory, 'data'));
const libraryDirectories = { games: ['Games', '01-游戏'], tools: ['Tools', '04-工具'] };
const defaultCategory = 'Uncategorized';
const toolsCategory = 'Utilities';
const legacyCategories = { 未分类: defaultCategory, 辅助工具: toolsCategory };
const launchTypes = new Set(['.exe', '.lnk', '.bat', '.cmd', '.html', '.htm', '.url']);
const importTypes = new Set([...launchTypes, '.apk', '.zip', '.7z', '.rar', '.iso']);
function localRules() {
  try { return JSON.parse(fs.readFileSync(path.join(data, 'local-library.json'), 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}
const { toolInfo = {}, nested = {}, knownLaunch = {}, collections = {}, metadataAliases = {} } = localRules();
const excluded = /^(?:_?commonredist|__unpack__|node_modules|dlss5.*|assets?|locales|resources|standalone|mono.*|dotnet|lib|plugins?|(?:game)?data|www|nwjs|tool|mtool|(?:video|movie|sound|audio|voice)s?|(?:save|savedata|saves)|manual|docs?|runtime.*|.*_data|.*备份.*|.*补丁.*|.*patch.*|.*存档.*|.*特典.*|.*声明.*|.*资源看我.*|.*(?:assetbundle|dnspy|tooltoedit).*)$/i;
const helper = /^(?:unins\d*|uninstall.*|install(?:er)?|setup.*|patch(?:er)?|.*(?:crashhandler|crashreport|update[r]?|subprocess|notification_helper|chromedriver|steamless|checksum|config|delfile|uninst|remove|ファイル破損|エンジン設定|アンインストール|セーブデータ|检查更新|移除工具|环境信息).*)$/i;
const wrapper = /^(?:boot|startup|bootmenu|launcher|startmenu|setting|settings|legui|leproc|steamclient|nw|nwjc|pythonw?|reipatcher|checkdisk|anticheat)$/i;
const cmp = new Intl.Collator('zh-Hans-u-co-pinyin', { numeric: true, sensitivity: 'base' });

function stored(p) {
  const full = path.resolve(p);
  const rel = path.relative(root, full);
  return !rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel)
    ? rel.replaceAll('\\', '/') : full;
}
function full(p) {
  return p ? path.resolve(root, p) : '';
}
function key(p) {
  try { return fs.realpathSync.native(full(p)).toLowerCase(); }
  catch { return full(p).toLowerCase(); }
}
const rowKey = row => key(row.identity || row.folder);
function stat(p) {
  try { return fs.statSync(p); } catch { return null; }
}
function children(dir) {
  try { return fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => cmp.compare(a.name, b.name)); }
  catch { return []; }
}
function dirs(dir) {
  return children(dir).filter(entry => entry.isDirectory() && !entry.name.startsWith('.butter-')).map(entry => path.join(dir, entry.name));
}
function titleFrom(name) {
  return name.replace(/^(?:\s*(?:\[[^\]]+\]|【[^】]+】))+/u, '')
    .replace(/[-. ]GoldBerg$/i, '').replace(/(?:\s*[（(]files[）)])$/i, '')
    .replace(/(?:\s*(?:官方中文版|汉化|DL\s*版|(?:ver\.?|v)\s*\d+(?:\.\d+)+))\s*$/iu, '').trim() || name;
}
function displayTitle(row, locale) {
  if (row.kind !== 'game' || row.overrides?.includes('title')) return row.title;
  return titleForLocale(row, locale);
}
function displayTitles(row) {
  return { 'zh-CN': displayTitle(row, 'zh-CN'), en: displayTitle(row, 'en') };
}
function candidates(folder) {
  const found = [];
  const work = [{ dir: folder, depth: 0 }];
  while (work.length) {
    const { dir, depth } = work.shift();
    for (const item of children(dir)) {
      const file = path.join(dir, item.name);
      if (item.isDirectory() && depth < 5 && !item.name.startsWith('.') && !excluded.test(item.name)) {
        work.push({ dir: file, depth: depth + 1 });
      }
      if (!item.isFile()) continue;
      const ext = path.extname(item.name).toLowerCase();
      const name = path.basename(item.name, path.extname(item.name));
      if (helper.test(name)) continue;
      const isScript = ['.bat', '.cmd'].includes(ext) && /(?:\bstart\b|\blaunch(?:er)?\b|\bplay\b|点我打开工具|use me to open the tool|启动|运行)/i.test(name);
      if (!['.exe', '.lnk', '.apk'].includes(ext) &&
        !(/\.html?$/i.test(ext) && /viewer/i.test(name)) &&
        !isScript) continue;
      let score = (ext === '.exe' ? 60 : ext === '.lnk' ? 33 : ext === '.apk' ? 8 : 39) - depth * 6;
      if (wrapper.test(name)) score -= 25;
      if (/^(?:engine|game|main)$/i.test(name)) score -= 2;
      if (/crack|^mypatch$|(?:^|[_ -])admin|steam_r18dlc|^(?:uninstall|update)|^startdata$/i.test(name)) score -= 41;
      if (/启动\b|中文启动|chs(?:[_ .-]|$)|_cn$|^new_/i.test(name)) score += 7;
      if (/_ai$|-32$|oldsystem|@config|_patch$/i.test(name)) score -= 14;
      if (/start$/i.test(name) && !/^start$/i.test(name)) score -= 5;
      found.push({ path: stored(file), name: item.name, score });
    }
  }
  return found.sort((a,b) => b.score - a.score || cmp.compare(a.path,b.path)).slice(0, 35);
}
function infer(folder, explicit = '') {
  const options = candidates(folder);
  const description = toolInfo[path.basename(folder)];
  const known = description?.[1] || knownLaunch[path.basename(folder)];
  const override = known ? path.join(folder, known) : '';
  const first = options.find(item => launchTypes.has(path.extname(item.path).toLowerCase()) && item.score >= 32);
  const second = options.find(item => item !== first && path.extname(item.path).toLowerCase() === '.exe' && item.score >= 40);
  const launch = explicit || (stat(override)?.isFile() ? stored(override) : first?.path || '');
  return {
    launch, candidates: options,
    review: !explicit && !known && Boolean(first && (second && first.score - second.score < 9 || /\.lnk$/i.test(first.path))),
    note: launch ? '' : options.some(item => /\.apk$/i.test(item.path)) ? '只发现 Android 安装包。' : '未发现可用的 Windows 启动入口。'
  };
}
function inventory() {
  const rows = [];
  const folders = names => names.flatMap(name => dirs(path.join(root, name)));
  for (const group of folders(libraryDirectories.games)) {
    for (const folder of dirs(group)) {
      const category = path.basename(group);
      const inherited = nested[path.basename(folder)];
      const collection = /^(?:合集_|Collection - )/i.test(category) || Object.hasOwn(collections, path.basename(folder));
      const sub = collection ? dirs(folder) : [];
      if (sub.length) {
        for (const child of sub) rows.push(previewFolder(child, 'game', collections[path.basename(folder)] || category));
      } else if (inherited && stat(path.join(folder, inherited[0]))?.isDirectory()) {
        const row = previewFolder(path.join(folder, inherited[0]), 'game', category);
        rows.push({ ...row, title: inherited[1], original: path.basename(folder) });
      } else rows.push(previewFolder(folder, 'game', category));
    }
  }
  for (const folder of folders(libraryDirectories.tools)) rows.push(previewFolder(folder, 'tool', toolsCategory));
  return rows;
}
function previewFolder(folder, kind, category) {
  const original = path.basename(folder);
  const info = kind === 'tool' ? toolInfo[original] : null;
  return {
    kind, category, title: info?.[0] || titleFrom(original), original, folder: stored(folder),
    description: info?.[2] || '', version: info?.[3] || '', ...infer(folder)
  };
}
function imports(paths, kind, category, batch) {
  if (!Array.isArray(paths) || paths.length > 250) throw Error('一次最多导入 250 个路径。');
  const output = new Map();
  for (const name of paths) {
    if (typeof name !== 'string' || !path.isAbsolute(name)) throw Error('请选择绝对文件路径。');
    const s = stat(name);
    const ext = path.extname(name).toLowerCase();
    if (!s || (!s.isDirectory() && (!s.isFile() || !importTypes.has(ext)))) {
      throw Error(`路径不存在或格式不受支持：${name}`);
    }
    const parent = s.isDirectory() ? name : path.dirname(name);
    const folders = batch && s.isDirectory() ? dirs(parent).filter(dir => !excluded.test(path.basename(dir))) : [parent];
    for (const folder of folders) {
      let row = previewFolder(folder, kind, category || (kind === 'tool' ? toolsCategory : defaultCategory));
      if (s.isFile()) {
        const explicit = stored(name);
        row = { ...row, identity: explicit, title: titleFrom(path.basename(name, path.extname(name))), review: false };
        if (launchTypes.has(ext)) { row.launch = stored(name); row.note = ''; }
        else { row.launch = ''; row.note = `已关联 ${ext.toUpperCase().slice(1)} 文件，需另行配置 Windows 入口。`; }
        if (!row.candidates.some(item => item.path === stored(name))) {
          row.candidates.unshift({ path: stored(name), name: path.basename(name), score: 100 });
        }
      }
      output.set(rowKey(row), row);
      if (output.size > 250) throw Error('扫描结果超过 250 项，请分批导入。');
    }
  }
  return [...output.values()];
}

class Library {
  constructor(directory = data) {
    fs.mkdirSync(directory, { recursive: true });
    this.directory = directory;
    this.db = new DatabaseSync(path.join(directory, 'library.sqlite'));
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, path_key TEXT NOT NULL UNIQUE, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS categories (name TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS ignored (path_key TEXT PRIMARY KEY);
      CREATE TABLE IF NOT EXISTS config (name TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
  }

  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); this.db.exec('COMMIT'); return result; }
    catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }

  get(id) {
    const row = this.db.prepare('SELECT value FROM items WHERE id = ?').get(id);
    if (!row) throw Error('此条目已从库中移除。');
    return JSON.parse(row.value);
  }

  list() {
    return this.db.prepare('SELECT value FROM items').all().map(row => JSON.parse(row.value));
  }

  category(name) {
    name = String(name || '').trim().slice(0, 70);
    if (!name) throw Error('请输入分类名称。');
    if (Object.hasOwn(legacyCategories, name)) name = legacyCategories[name];
    this.db.prepare('INSERT OR IGNORE INTO categories VALUES (?)').run(name);
    return name;
  }

  categories() {
    return this.db.prepare('SELECT name FROM categories').all().map(row => row.name).sort(cmp.compare);
  }

  alterCategory(before, after) {
    if (before === defaultCategory || before === '未分类') throw Error('未分类是默认分类。');
    return this.transaction(() => {
      const name = this.category(after || defaultCategory);
      if (name === before) return;
      for (const item of this.list().filter(item => item.category === before)) this.write({ ...item, category: name });
      this.db.prepare('DELETE FROM categories WHERE name = ?').run(before);
    });
  }

  setting(name, value) {
    if (value === undefined) return JSON.parse(this.db.prepare('SELECT value FROM config WHERE name=?').get(name)?.value || 'null');
    this.db.prepare('INSERT OR REPLACE INTO config VALUES (?, ?)').run(name, JSON.stringify(value));
    return value;
  }

  duplicate(row) {
    const direct = this.db.prepare('SELECT id FROM items WHERE path_key = ?').get(rowKey(row));
    if (direct) return direct;
    if (!row.launch) return null;
    const launchKey = key(row.launch);
    return this.list().find(item => item.launch && key(item.launch) === launchKey);
  }

  write(row) {
    this.db.prepare(`INSERT INTO items VALUES (?, ?, ?) ON CONFLICT(id)
      DO UPDATE SET path_key=excluded.path_key, value=excluded.value`).run(row.id, rowKey(row), JSON.stringify(row));
    return row;
  }

  add(rows, { rescan = false } = {}) {
    return this.transaction(() => {
      const added = [], duplicates = [], ignored = [];
      for (const row of rows) {
        const pathKey = rowKey(row);
        const dup = this.duplicate(row);
        if (dup) { duplicates.push({ ...row, existingId: dup.id }); continue; }
        if (rescan && this.db.prepare('SELECT 1 FROM ignored WHERE path_key = ?').get(pathKey)) { ignored.push(row); continue; }
        added.push(this.addItem(row));
      }
      return { added, duplicates, ignored };
    });
  }

  addItem(row) {
    this.db.prepare('DELETE FROM ignored WHERE path_key = ?').run(rowKey(row));
    return this.write({
      ...row, id: randomUUID(), category: this.category(row.category || defaultCategory), addedAt: new Date().toISOString(),
      lastLaunch: '', launches: 0, favorite: false, args: '', cwd: '',
      metadata: null, scrape: row.kind === 'game' ? 'new' : '', notes: row.note || ''
    });
  }

  preview(rows) {
    return rows.map(row => ({
      ...row, existingId: this.duplicate(row)?.id || ''
    }));
  }

  edit(id, change, locale) {
    const old = this.get(id);
    const row = { ...old };
    const renamed = typeof change.title === 'string' && change.title.trim() !== displayTitle(old, locale);
    if ((old.archive || old.archiveJob) && ['kind', 'folder', 'launch', 'cwd', 'args'].some(name => typeof change[name] === 'string' && change[name] !== old[name])) {
      throw Error('请先恢复游戏，再调整游戏路径或启动设置。');
    }
    for (const name of ['title', 'category', 'kind', 'folder', 'launch', 'cwd', 'args', 'developer', 'release', 'description', 'notes']) {
      if (name === 'title' && !renamed) continue;
      if (typeof change[name] === 'string') {
        row[name] = (name === 'args' ? change[name] : change[name].trim()).slice(0, name === 'description' || name === 'notes' ? 20000 : 4000);
      }
    }
    const metadataFields = ['developer', 'release', 'description'].filter(name => Object.hasOwn(change, name));
    if (metadataFields.length || renamed) {
      const overrides = new Set([...(old.overrides || []), ...metadataFields]);
      if (renamed && row.kind === 'game') {
        if (row.title === titleForLocale({ ...old, kind: row.kind }, locale)) overrides.delete('title');
        else overrides.add('title');
      }
      if (overrides.size || old.overrides) row.overrides = [...overrides];
    }
    if (typeof change.favorite === 'boolean') row.favorite = change.favorite;
    if (!row.title || !row.folder || !['game', 'tool'].includes(row.kind)) throw Error('名称、类型和所在文件夹为必填项。');
    if (row.folder !== old.folder && !stat(full(row.folder))?.isDirectory()) throw Error('找不到所选文件夹。');
    if (row.launch !== old.launch && row.launch && (!launchTypes.has(path.extname(row.launch).toLowerCase()) || !stat(full(row.launch))?.isFile())) {
      throw Error('请选择存在的 EXE、快捷方式、脚本或 HTML 文件。');
    }
    if (row.cwd !== old.cwd && row.cwd && !stat(full(row.cwd))?.isDirectory()) throw Error('工作目录不存在。');
    if (old.identity && row.launch !== old.launch && row.launch) row.identity = stored(full(row.launch));
    const duplicate = this.duplicate(row);
    if (duplicate && duplicate.id !== id) throw Error('该文件夹已在库中。');
    row.category = this.category(row.category || defaultCategory);
    for (const name of ['folder', 'launch', 'cwd']) if (row[name]) row[name] = stored(full(row[name]));
    if (row.launch !== old.launch || row.cwd !== old.cwd || change.confirmLaunch === true) row.review = false;
    if (row.folder !== old.folder) row.candidates = candidates(full(row.folder));
    return this.write(row);
  }

  removeItem(row, ignoreFolder = false) {
    if (row.archive || row.archiveJob) throw Error('请先恢复游戏，再从库中移除。');
    const ignore = this.db.prepare('INSERT OR IGNORE INTO ignored VALUES (?)');
    ignore.run(rowKey(row));
    if (ignoreFolder) ignore.run(key(row.folder));
    this.db.prepare('DELETE FROM items WHERE id=?').run(row.id);
    return row;
  }

  remove(id) {
    return this.transaction(() => this.removeItem(this.get(id)));
  }

  restore(row) {
    return this.transaction(() => {
      if (this.duplicate(row)) throw Error('此条目已重新导入。');
      this.db.prepare('DELETE FROM ignored WHERE path_key=?').run(rowKey(row));
      const category = Object.hasOwn(legacyCategories, row.category) ? legacyCategories[row.category] : row.category;
      return this.write({ ...row, category: this.categories().includes(category) ? category : defaultCategory });
    });
  }

  seed() {
    const oldCategories = new Set(this.categories());
    const obsolete = Object.entries(legacyCategories).filter(([old]) => oldCategories.has(old));
    if (obsolete.length) this.transaction(() => {
      const update = this.db.prepare("UPDATE items SET value = json_set(value, '$.category', ?) WHERE json_extract(value, '$.category') = ?");
      const remove = this.db.prepare('DELETE FROM categories WHERE name = ?');
      for (const [old, name] of obsolete) {
        this.category(name);
        update.run(name, old);
        remove.run(old);
      }
    });
    if (!this.setting('seeded')) {
      this.category(defaultCategory);
      this.add(inventory(), { rescan: true });
      this.setting('seeded', true);
    }
  }
}

module.exports = { Library, root, data, full, stored, key, stat, inventory, imports, candidates, launchTypes, titleFrom, displayTitle, displayTitles, libraryDirectories, metadataAliases, defaultCategory, toolsCategory };
