const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { root, data, full, stored, key, launchTypes, libraryDirectories, displayTitle, displayTitles } = require('./library.cjs');

const present = filename => fs.existsSync(filename) || fs.lstatSync(filename, { throwIfNoEntry: false }) != null;
const nameOf = row => row.identity || row.folder;
const sequence = names => JSON.stringify([...names].sort());
const text = value => String(value || '').normalize('NFKC');
const versionPattern = /(?:[\s._-]|^)(?:v(?:er(?:sion)?)?\.?\s*)?(\d+(?:\.\d+){1,3}[a-z]?)(?=$|[\s)\]_-])/iu;
const productPattern = /(?:^|[^a-z0-9])((?:rj|vj|bj)\d{5,10})(?!\d)/giu;
const singleFiles = new Set(['.apk', '.zip', '.7z', '.rar', '.iso', '.lnk', '.url']);

function inside(parent, child) {
  const rel = path.relative(parent, child);
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel));
}

function segment(value) {
  let name = String(value).replace(/[<>:"/\\|?*\u0000-\u001f]/gu, '_').trim().replace(/[ .]+$/u, '');
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(name) || /^\.butter-/iu.test(name)) name = '_' + name;
  return name || '_';
}

function identity(row) {
  const filename = full(row.identity);
  const loose = filename && singleFiles.has(path.extname(filename).toLowerCase());
  const basename = loose ? path.parse(filename).name : path.basename(full(row.folder));
  const sources = [row.metadata, ...(row.catalog?.stores || [])].filter(Boolean);
  const labels = [row.title, loose ? '' : row.original, basename, row.metadata?.title,
    ...(row.metadata?.aliases || []), ...(row.catalog?.aliases || [])].map(text);
  const ids = new Set(labels.flatMap(label => [...label.matchAll(productPattern)].map(match => 'dlsite:' + match[1].toLowerCase())));
  for (const source of sources) if (source.source && source.ref) ids.add(text(source.source).toLowerCase() + ':' + text(source.ref).toLowerCase());
  const titles = new Set(labels.flatMap(label => [label, ...label.split(/\s+[-–—|／/]\s+/u)]).map(label => {
    return label.replace(/^(?:\s*(?:\[[^\]]+\]|【[^】]+】))+/u, '')
      .replace(productPattern, ' ').replace(versionPattern, ' ').replace(/(?:官方中文版|汉化版?|中文版|DL版|機翻|机翻|[\s_-](?:chs|cn|uncensored|goldberg|x64))\s*$/iu, '')
      .replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  }).filter(label => /\p{L}/u.test(label) && (label.length >= 5 || (/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u.test(label) && label.length >= 3))
    && !['launcher', 'setup', 'start', 'play', 'application', 'untitled'].includes(label)));
  return { ids, titles, version: row.version || text(basename).match(versionPattern)?.[1] || '' };
}

function overlaps(left, right) {
  return [...left].some(value => right.has(value));
}

function available(target) {
  if (!present(target)) return target;
  const parent = path.dirname(target);
  const base = path.basename(target);
  for (let i = 2; ; i++) {
    const candidate = path.join(parent, base + ' (' + i + ')');
    if (!present(candidate)) return candidate;
  }
}

function managedPath(row) {
  return row.kind === 'tool' ? path.join(root, 'Tools') : path.join(root, 'Games', segment(row.category));
}

function plan(library, rows, managed, indexedId = '') {
  const saved = library.list().filter(row => row.id !== indexedId).map(row => ({
    row, ...identity(row), fileKey: key(nameOf(row)), launchKey: row.launch ? key(row.launch) : ''
  }));
  return rows.map(row => {
    const incoming = identity(row);
    const fileKey = key(nameOf(row));
    const launchKey = row.launch ? key(row.launch) : '';
    const providers = new Set([...incoming.ids].map(id => id.split(':')[0]));
    const same = saved.find(old => old.fileKey === fileKey || (launchKey && old.launchKey === launchKey));
    const matches = same ? [] : saved.filter(old => {
      if (old.row.kind !== row.kind) return false;
      if (overlaps(incoming.ids, old.ids)) return true;
      const conflicting = [...old.ids].some(id => providers.has(id.split(':')[0]));
      return !conflicting && overlaps(incoming.titles, old.titles);
    }).map(old => ({
      id: old.row.id, title: displayTitle(old.row), displayTitles: displayTitles(old.row), folder: old.row.folder, version: old.version,
      canReplace: !old.row.archive && !old.row.archiveJob
    }));
    const folder = full(row.folder);
    const parent = managedPath(row);
    const file = full(row.identity);
    const linkOnly = managed && file && !inside(parent, folder);
    const needsFolder = Boolean(linkOnly && !singleFiles.has(path.extname(file).toLowerCase()));
    const target = !managed || inside(parent, folder) && folder !== parent
      ? folder
      : available(path.join(parent, segment(linkOnly ? path.parse(file).name : path.basename(folder))));
    return {
      ...row, version: incoming.version, existingId: same?.row.id || '', matches, needsFolder,
      destination: stored(target)
    };
  });
}

function safeDirectory(parent, directory) {
  if (!inside(parent, directory)) throw Error('目标目录超出游戏库。');
  const rootPath = fs.realpathSync.native(parent);
  let current = parent;
  for (const part of path.relative(parent, directory).split(path.sep).filter(Boolean)) {
    current = path.join(current, part);
    if (!present(current)) fs.mkdirSync(current);
    const entry = fs.lstatSync(current);
    if (!entry.isDirectory() || entry.isSymbolicLink() || !inside(rootPath, fs.realpathSync.native(current))) {
      throw Error('收录目录不能是链接或重定向目录。');
    }
  }
}

function checkSource(source, recursive, destination, items, id) {
  const info = fs.lstatSync(source);
  if (info.isSymbolicLink() || (recursive ? !info.isDirectory() : !info.isFile())) throw Error('请选择普通游戏文件或文件夹。');
  const app = path.dirname(__dirname);
  if ([app, data].some(directory => inside(directory, source) || inside(source, directory))) {
    throw Error('不能导入 Trove 程序或数据目录。');
  }
  if (!recursive) return;
  const home = os.homedir();
  const protectedPaths = [home, root, path.parse(source).root,
    ...['Desktop', 'Downloads', 'Documents', 'OneDrive', 'AppData'].map(name => path.join(home, name)),
    ...Object.values(libraryDirectories).flat().map(name => path.join(root, name))];
  const realSource = fs.realpathSync.native(source);
  const redirected = path.relative(source, realSource) !== '';
  const categoryRoot = libraryDirectories.games.some(name => path.dirname(source) === path.join(root, name));
  if (redirected || protectedPaths.some(dir => path.relative(dir, source) === '') || categoryRoot || inside(source, destination) ||
    items.some(row => row.id !== id && inside(source, full(row.folder)))) {
    throw Error('请选择独立的游戏文件夹，或按子文件夹批量导入。');
  }
}

function filesAt(source, directory) {
  const files = new Map();
  function scan(filename, name) {
    const stat = fs.lstatSync(filename);
    if (stat.isSymbolicLink() || (!stat.isDirectory() && !stat.isFile())) throw Error('游戏文件夹包含无法安全搬入的链接。');
    if (stat.isDirectory()) {
      files.set(name, null);
      for (const entry of fs.readdirSync(filename).sort()) scan(path.join(filename, entry), path.join(name, entry));
    } else files.set(name, [stat.size, stat.mtimeMs, stat.ino]);
  }
  scan(source, directory ? '' : path.basename(source));
  return files;
}

function unchanged(left, right) {
  return JSON.stringify([...left]) === JSON.stringify([...right]);
}

async function digest(filename) {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(filename)) hash.update(chunk);
  return hash.digest('hex');
}

function relocate(row, destination, source, single) {
  const remap = value => {
    if (!value) return value;
    const absolute = full(value);
    if (single) return key(absolute) === key(source) ? stored(path.join(destination, path.basename(source))) : value;
    return inside(source, absolute) ? stored(path.join(destination, path.relative(source, absolute))) : value;
  };
  const moved = { ...row, folder: stored(destination), launch: remap(row.launch),
    candidates: row.candidates?.map(candidate => ({ ...candidate, path: remap(candidate.path) })) };
  if (single) moved.original = path.parse(source).name;
  if (row.cwd) moved.cwd = remap(row.cwd);
  if (row.savePaths) moved.savePaths = row.savePaths.map(remap);
  delete moved.identity; // A managed copy occupies its own directory, which inventory uses as its identity.
  return moved;
}

function removeTemporary(parent, directory) {
  if (!inside(parent, directory) || path.dirname(directory) !== parent ||
    !path.basename(directory).startsWith('.butter-intake-') || fs.lstatSync(directory).isSymbolicLink()) throw Error('临时目录位置无效。');
  fs.rmSync(directory, { recursive: true });
}

async function stage(library, row, destination, system) {
  const parent = path.dirname(destination);
  const folder = full(row.folder);
  const single = Boolean(row.identity);
  const source = single ? full(row.identity) : folder;
  checkSource(source, !single, destination, library.list(), row.id);
  safeDirectory(root, parent);
  const work = fs.mkdtempSync(path.join(parent, '.butter-intake-'));
  const content = path.join(work, 'content');
  try {
    const snapshot = filesAt(source, !single);
    if (single) fs.mkdirSync(content);
    await fs.promises.cp(source, single ? path.join(content, path.basename(source)) : content,
      { recursive: !single, force: false, errorOnExist: true, preserveTimestamps: true });
    const copied = filesAt(content, true);
    if (single) copied.delete('');
    if (copied.size !== snapshot.size || [...snapshot].some(([name, info]) =>
      !copied.has(name) || copied.get(name)?.[0] !== info?.[0])) throw Error('文件校验失败，已保留原文件。');
    for (const [name, info] of snapshot) {
      if (!info) continue;
      const original = single ? source : path.join(source, name);
      const copy = path.join(content, name);
      if (await digest(original) !== await digest(copy)) throw Error('文件校验失败，已保留原文件。');
    }
    if (!unchanged(snapshot, filesAt(source, !single))) throw Error('源文件在导入期间发生变化，请关闭游戏后重试。');
    let launch = row.launch;
    if (!single && path.extname(launch || '').toLowerCase() === '.lnk' && system.readShortcut) {
      const target = (await system.readShortcut(full(launch)).catch(() => null))?.target;
      if (target && inside(source, target) && launchTypes.has(path.extname(target).toLowerCase()) && present(target)) launch = stored(target);
    }
    const entry = relocate({ ...row, launch }, destination, source, single);
    if (entry.launch && inside(destination, full(entry.launch)) && !fs.statSync(path.join(content, path.relative(destination, full(entry.launch)))).isFile()) {
      throw Error('收录后的启动入口无效。');
    }
    return { parent, work, content, source, single, snapshot, entry };
  } catch (error) {
    removeTemporary(parent, work);
    throw error;
  }
}

function retireSource(staged) {
  const { source, single, snapshot } = staged;
  const parent = path.dirname(source);
  if (!unchanged(snapshot, filesAt(source, !single))) throw Error('源文件有变化，原文件已保留。');
  const holding = fs.mkdtempSync(path.join(parent, '.butter-intake-'));
  const previous = path.join(holding, path.basename(source));
  try {
    fs.renameSync(source, previous);
    if (!unchanged(snapshot, filesAt(previous, !single))) {
      fs.renameSync(previous, source);
      throw Error('源文件有变化，原文件已保留。');
    }
  } catch (error) {
    if (!present(previous)) removeTemporary(parent, holding);
    throw error;
  }
  removeTemporary(parent, holding);
}

function ownsFolder(row, others) {
  const folder = full(row.folder);
  return Object.values(libraryDirectories).flat().some(name => {
    const base = path.join(root, name);
    const rel = path.relative(base, folder);
    return rel && inside(base, folder) && (!libraryDirectories.games.includes(name) || rel.includes(path.sep));
  }) && !others.some(other => inside(folder, full(other.folder)) || inside(full(other.folder), folder));
}

function recoverOld(row) {
  const folder = full(row.folder);
  if (!present(folder)) return '';
  if (path.relative(folder, fs.realpathSync.native(folder)) !== '' || fs.lstatSync(folder).isSymbolicLink()) {
    throw Error('旧版文件夹使用重定向，已保留原位置。');
  }
  const backup = path.join(root, '.trove-replaced');
  safeDirectory(root, backup);
  const destination = available(path.join(backup, segment(path.basename(folder))));
  fs.renameSync(folder, destination);
  return stored(destination);
}

function validateChoice(item, decision) {
  if (item.existingId && !decision.indexed) throw Error('这份文件已在库中。');
  if (item.needsFolder) throw Error('请选取游戏所在的独立文件夹，或关闭搬入分类目录。');
  if (sequence(item.matches.map(match => match.id)) !== sequence(decision.matches || []) ||
    (item.matches.length && !['new', 'old', 'both'].includes(decision.choice))) {
    throw Error('重复项有变化，请重新检查路径并选择保留的版本。');
  }
  if (decision.choice === 'new' && item.matches.some(match => !match.canReplace)) throw Error('请先恢复已归档的旧版。');
}

async function accept(library, row, decision, managed, system = {}) {
  const indexedId = decision.indexed ? row.id : '';
  const initial = plan(library, [row], managed, indexedId)[0];
  validateChoice(initial, decision);
  if (initial.matches.length && decision.choice === 'old') return { skipped: true };
  const destination = full(initial.destination);
  const needsMove = managed && path.relative(full(row.folder), destination) !== '';
  const staged = needsMove ? await stage(library, row, destination, system) : null;
  const warnings = [];
  const backups = [];
  let added;
  let previous = [];
  let published = false;
  try {
    library.transaction(() => {
      if (indexedId && JSON.stringify(library.get(indexedId)) !== JSON.stringify(row)) throw Error('条目已变化，请重新检查路径。');
      const current = plan(library, [row], managed, indexedId)[0];
      validateChoice(current, decision);
      if (current.destination !== initial.destination) throw Error('收录目录已变化，请重新检查路径。');
      if (staged) {
        if (present(destination)) throw Error('收录目录已被占用。');
        fs.renameSync(staged.content, destination);
        published = true;
      }
      const entry = { ...(staged?.entry || row), version: initial.version };
      if (decision.choice === 'new') {
        const ids = new Set(current.matches.map(match => match.id));
        const rows = library.list();
        previous = rows.filter(old => ids.has(old.id)).map(old => {
          const exclusive = ownsFolder(old, [...rows.filter(other => other.id !== old.id && other.id !== indexedId), entry]);
          library.removeItem(old, exclusive);
          return { old, exclusive };
        });
      }
      added = indexedId ? library.write(entry) : library.addItem(entry);
      if (previous.length) {
        const old = previous.map(item => item.old);
        const catalogue = old.find(item => item.metadata);
        added = library.write({ ...added, favorite: Boolean(added.favorite || old.some(item => item.favorite)),
          launches: (added.launches || 0) + old.reduce((total, item) => total + (item.launches || 0), 0),
          lastLaunch: [added.lastLaunch, ...old.map(item => item.lastLaunch)].filter(Boolean).sort().at(-1) || '',
          metadata: added.metadata || catalogue?.metadata || null, scrape: added.metadata ? added.scrape : catalogue?.scrape || added.scrape,
          catalog: added.catalog || catalogue?.catalog, coverAsset: added.coverAsset || catalogue?.coverAsset
        });
      }
    });
  } catch (error) {
    if (published) fs.renameSync(destination, staged.content);
    if (staged) removeTemporary(staged.parent, staged.work);
    throw error;
  }
  if (staged) {
    try { removeTemporary(staged.parent, staged.work); } catch (error) { warnings.push(error.message); }
    try {
      if (!fs.statSync(destination).isDirectory()) throw Error('收录目录已变化，请重新检查路径。');
      retireSource(staged);
    } catch (error) { warnings.push(stored(staged.source) + ' · ' + error.message); }
  }
  for (const { old, exclusive } of previous) {
    if (!exclusive) {
      warnings.push(old.folder + ' · ' + '旧版文件已留在原位置。');
      continue;
    }
    try {
      const backup = recoverOld(old);
      if (backup) backups.push(backup);
    } catch (error) { warnings.push(old.folder + ' · ' + error.message); }
  }
  return { added, warnings, backups };
}

module.exports = { plan, accept };
