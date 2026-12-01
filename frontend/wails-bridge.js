if (!window.trove) {
  document.documentElement.dataset.host = 'wails';
  const call = (action, ...args) => window.go.main.App.Call(action, args);
  const actions = [
    'state', 'preferences', 'preview', 'import', 'rescan', 'edit', 'candidates',
    'remove', 'restore', 'category-add', 'category-change', 'start', 'folder', 'source-open',
    'metadata-search', 'metadata-apply', 'metadata-batch', 'catalog-batch', 'tag-translations', 'title-refresh',
  ];
  window.trove = Object.assign(Object.fromEntries(actions.map(action => [action, (...args) => call(action, ...args)])), {
    pick: (kind, start) => window.go.main.App.Pick(kind, start || '', locale.language).then(paths => paths || []),
    nativeTheme: mode => window.go.main.App.NativeTheme(mode),
    cover: name => '/covers/' + encodeURIComponent(name),
    onFileDrop: callback => window.runtime.OnFileDrop((_x, _y, paths) => callback(paths), false),
    onProgress: callback => window.runtime.EventsOn('metadata-progress', callback),
    onCatalogProgress: callback => window.runtime.EventsOn('catalog-progress', callback),
    onWorkspaceBusy: callback => window.runtime.EventsOn('workspace-busy', callback)
  });
}
