const path = require('node:path');
const { Library, root, full, stat, inventory, imports, candidates, displayTitle, displayTitles } = require('./library.cjs');
const metadata = require('./metadata.cjs');
const { openTarget } = require('./launch.cjs');
const { enrich } = require('./catalog.cjs');
const { tagTranslations } = require('./tag-translations.cjs');
const { plan, accept } = require('./intake.cjs');

function createService(system, emit) {
  const undo = new Map();
  const starting = new Set();
  const library = new Library();
  library.seed();
  let batch, catalogue, importing, titles;
  const handlers = new Map();
  const handle = (action, callback) => handlers.set(action, callback);

  function gui(item) {
    const { archive, archiveJob, lastArchive, savePaths, ...fields } = item;
    return {
      ...fields, displayTitle: displayTitle(item), displayTitles: displayTitles(item), archive: Boolean(archive), archiveJob: Boolean(archiveJob),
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
  handle('preview', (paths, kind, category, batch, managed = true) =>
    plan(library, imports(paths, kind === 'tool' ? 'tool' : 'game', category, batch), managed));
  handle('import', async (paths, kind, category, group, selected, managed = true) => {
    if (importing) throw Error('正在收录文件，请稍候。');
    if (batch || catalogue) throw Error('作品资料正在更新。');
    importing = true;
    try {
      const rows = imports(paths, kind === 'tool' ? 'tool' : 'game', category, group);
      const choices = selected ?? rows.map(row => row.identity || row.folder);
      const decisions = new Map(choices.map(choice => typeof choice === 'string'
        ? [choice, { matches: [] }] : [choice.key, { choice: choice.choice, matches: choice.matches }]));
      const result = { added: [], skipped: 0, failed: [], warnings: [], backups: [] };
      for (const row of rows) {
        const decision = decisions.get(row.identity || row.folder);
        if (!decision) continue;
        try {
          const entry = await accept(library, row, decision, managed, system);
          if (entry.skipped) result.skipped++;
          else {
            result.added.push(gui(entry.added));
            result.warnings.push(...entry.warnings);
            result.backups.push(...entry.backups);
          }
        } catch (error) {
          result.failed.push({ title: row.title, message: error.message });
        }
      }
      return result;
    } finally {
      importing = false;
    }
  });
  handle('rescan', () => {
    if (importing) throw Error('正在收录文件，请稍候。');
    const result = library.add(inventory(), { rescan: true });
    return { added: result.added.length, ignored: result.ignored.length };
  });
  handle('edit', (id, fields, locale) => {
    return gui(library.edit(id, fields, locale));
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
  handle('metadata-search', async (query, source, locale) => (await metadata.search(query, source)).map(result => {
    const { source, ref, title, url, developer, release, score, titleLanguages } = result;
    const row = { kind: 'game', title, metadata: { ...result, localizedTitles: titleLanguages } };
    return { source, ref, url, title: displayTitle(row, locale), developer, release, score };
  }));
  handle('metadata-apply', async (id, source, ref, url) => gui(await metadata.apply(library, id, { source, ref, url })));
  handle('title-refresh', async () => {
    if (titles) return titles;
    titles = metadata.refreshTitleNames(library);
    try { return await titles; } finally { titles = null; }
  });
  handle('metadata-batch', async () => {
    if (importing) throw Error('正在收录文件，请稍候。');
    if (batch) return batch;
    if (catalogue) throw Error('制作方和标签正在更新。');
    batch = metadata.batch(library, progress => emit('metadata-progress', progress));
    try { return await batch; } finally { batch = null; }
  });
  handle('catalog-batch', async () => {
    if (importing) throw Error('正在收录文件，请稍候。');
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
