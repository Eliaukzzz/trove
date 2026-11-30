const path = require('node:path');
const { Library, root, full, stat, inventory, imports, candidates } = require('./library.cjs');
const metadata = require('./metadata.cjs');
const { openTarget } = require('./launch.cjs');
const { enrich } = require('./catalog.cjs');
const { tagTranslations } = require('./tag-translations.cjs');

function createService(system, emit) {
  const undo = new Map();
  const starting = new Set();
  const library = new Library();
  library.seed();
  let batch, catalogue;
  const handlers = new Map();
  const handle = (action, callback) => handlers.set(action, callback);

  function gui(item) {
    const { archive, archiveJob, lastArchive, savePaths, ...fields } = item;
    return {
      ...fields, archive: Boolean(archive), archiveJob: Boolean(archiveJob),
      launchExists: !item.archive && !item.archiveJob && Boolean(stat(full(item.launch))?.isFile()),
      folderExists: Boolean(stat(full(item.folder))?.isDirectory())
    };
  }

  handle('state', () => ({
    items: library.list().map(gui), categories: library.categories(), root,
    preferences: library.setting('preferences') || {}, scraping: Boolean(batch),
    cataloguing: Boolean(catalogue)
  }));
  handle('tag-translations', tagTranslations);
  handle('preferences', value => {
    const keys = ['sort', 'view', 'direction', 'showUnrated', 'themeMode'];
    if (['system', 'en', 'zh-CN'].includes(value.languageMode)) keys.push('languageMode');
    return library.setting('preferences', { ...library.setting('preferences'), ...Object.fromEntries(keys.filter(key => Object.hasOwn(value, key)).map(key => [key, value[key]])) });
  });
  if (system.pick) handle('pick', system.pick);
  handle('preview', (paths, kind, category, batch) => library.preview(imports(paths, kind === 'tool' ? 'tool' : 'game', category, batch)));
  handle('import', (paths, kind, category, batch, selected) => {
    let rows = imports(paths, kind === 'tool' ? 'tool' : 'game', category, batch);
    if (Array.isArray(selected)) rows = rows.filter(row => selected.includes(row.identity || row.folder));
    return library.add(rows);
  });
  handle('rescan', () => {
    const result = library.add(inventory(), { rescan: true });
    return { added: result.added.length, ignored: result.ignored.length };
  });
  handle('edit', (id, fields) => {
    return gui(library.edit(id, fields));
  });
  handle('candidates', (id, folder) => candidates(full(folder || library.get(id).folder)));
  handle('remove', id => {
    undo.set(id, library.remove(id));
  });
  handle('restore', id => {
    if (!undo.has(id)) throw Error('撤销记录已失效。');
    const result = library.restore(undo.get(id));
    undo.delete(id);
    return gui(result);
  });
  handle('category-add', name => library.category(name));
  handle('category-change', (before, after) => library.alterCategory(before, after));
  handle('start', async id => {
    const item = library.get(id);
    if (item.archive || item.archiveJob) throw Error('请先恢复游戏，再启动。');
    if (starting.has(id)) throw Error('游戏正在启动。');
    starting.add(id);
    try {
      await openTarget(full(item.launch), item.args, full(item.cwd), system);
      const current = library.get(id);
      return gui(library.write({ ...current, lastLaunch: new Date().toISOString(), launches: current.launches + 1 }));
    } finally { starting.delete(id); }
  });
  handle('folder', async id => {
    const dir = full(library.get(id).folder);
    if (!stat(dir)?.isDirectory()) throw Error('文件夹不存在，请在编辑中更新路径。');
    await system.openPath(dir);
  });
  handle('source-open', async (id, ref) => {
    const row = library.get(id);
    const sources = [row.catalog?.twoDFan, row.catalog?.ggbases, ...(row.catalog?.stores || [])];
    const source = ref ? sources.find(entry => entry?.ref === ref)?.url : row.metadata?.url;
    if (!source || !/^https:\/\/(?:vndb\.org|www\.dlsite\.com|store\.steampowered\.com|2dfan\.com|www\.2dfan\.com|www\.ggbases\.com)\//.test(source)) throw Error('来源链接不可用。');
    await system.openExternal(source);
  });
  handle('metadata-search', (query, source) => metadata.search(query, source).then(results => results.map(({ source, ref, title, developer, release, score }) => ({ source, ref, title, developer, release, score }))));
  handle('metadata-apply', async (id, source, ref) => gui(await metadata.apply(library, id, { source, ref })));
  handle('metadata-batch', async () => {
    if (batch) return batch;
    if (catalogue) throw Error('制作方和标签正在更新。');
    batch = metadata.batch(library, progress => emit('metadata-progress', progress));
    try { return await batch; } finally { batch = null; }
  });
  handle('catalog-batch', async () => {
    if (catalogue) return catalogue;
    if (batch) throw Error('作品资料正在更新。');
    catalogue = enrich(library, { notify: progress => emit('catalog-progress', progress) });
    try { return await catalogue; } finally { catalogue = null; }
  });
  return {
    handlers,
    async call(action, args) {
      const handler = handlers.get(action);
      if (!handler) throw Error('未知的应用请求。');
      return handler(...args);
    }
  };
}

module.exports = { createService };
