const api = window.trove;
const t = locale.t;
const $ = selector => document.querySelector(selector);
const dialog = $('#dialog');
const main = $('#main');
const search = $('#search');
const icons = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M10 3h4l.5 2.4 2 .9 2.2-1.2 2.2 2.2-1.2 2.2.9 2 2.4.5v4l-2.4.5-.9 2 1.2 2.2-2.2 2.2-2.2-1.2-2 .9L14 23h-4l-.5-2.4-2-.9-2.2 1.2L3 18.7l1.2-2.2-.9-2L1 14v-4l2.4-.5.9-2L3.1 5.3l2.2-2.2 2.2 1.2 2-.9L10 3Z" transform="translate(1.2 .8) scale(.9)"/>',
  game: '<path d="M7 7h10a4 4 0 0 1 3.8 3.2l1 5a2.5 2.5 0 0 1-4.2 2.2L15 15H9l-2.6 2.4a2.5 2.5 0 0 1-4.2-2.2l1-5A4 4 0 0 1 7 7Z"/><path d="M8 9.5v5m-2.5-2.5h5m5.5-.7h.01m2 2h.01"/>',
  tool: '<path d="M14 7a4 4 0 0 0-5 5l-6 6a2.1 2.1 0 0 0 3 3l6-6a4 4 0 0 0 5-5l-2.7 2.7-3-3L14 7Z"/><path d="m18 3 3 3m-4.5 1.5 4-4"/>',
  star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sort: '<path d="M4 6h16M7 12h10m-7 6h4"/>',
  spark: '<path d="M12 2.5c0 5.4 4.1 9.5 9.5 9.5-5.4 0-9.5 4.1-9.5 9.5 0-5.4-4.1-9.5-9.5-9.5 5.4 0 9.5-4.1 9.5-9.5ZM19 3v4m-2-2h4"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  'arrow-up': '<path d="M12 20V4m-5 5 5-5 5 5"/>',
  'arrow-down': '<path d="M12 4v16m-5-5 5 5 5-5"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  list: '<path d="M9 6h11M9 12h11m-11 6h11M4 6h.01M4 12h.01M4 18h.01" stroke-width="2"/>',
  play: '<path d="m8 5 11 7-11 7Z" fill="currentColor" stroke-width="1"/>',
  folder: '<path d="M3 18V6a2 2 0 0 1 2-2h4l2.2 2.5H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  edit: '<path d="M14.5 6.5 17.5 9.5M5 19l4.1-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L5 19Z"/>',
  external: '<path d="M13 4h7v7m0-7-9 9m-2-8H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
  upload: '<path d="M12 15V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 3v7m4-7v7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  refresh: '<path d="M20 10a8 8 0 1 0-1.4 7.2M20 4v6h-6"/>',
  restore: '<path d="M3 11a9 9 0 1 1 1 6M3 5v6h6m3-4v5l3 2"/>'
};
const icon = name => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${icons[name] || ''}</svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const attribute = esc;
const date = value => value ? new Intl.DateTimeFormat(locale.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—';
let collator;
const sections = {
  all: ['我的游戏库', '全部游戏', 'GAME LIBRARY', 'game'],
  recent: ['最近启动', '启动记录', 'RECENTLY PLAYED', 'clock'],
  favorites: ['我的收藏', '收藏条目', 'FAVORITES', 'star'],
  tools: ['本地工具', '全部工具', 'UTILITIES', 'tool'],
  pending: ['待补资料', '待匹配游戏', 'METADATA', 'spark'],
  review: ['启动入口', '需要核对的条目', 'LAUNCH TARGETS', 'folder']
};
const state = {
  category: '', section: 'all', items: [], categories: [], sort: 'alpha', direction: 'asc',
  view: 'grid', showUnrated: true, themeMode: 'system', languageMode: 'system', maker: '', tagSource: '', tags: new Set(),
  scraping: false, cataloguing: false, refreshingTranslations: false, refreshingTitles: false
};
function applyLocale() {
  locale.use(state.languageMode);
  collator = new Intl.Collator(locale.language, { numeric: true, sensitivity: 'base' });
  locale.apply();
}
applyLocale();
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  document.documentElement.dataset.theme = state.themeMode === 'system' ? (systemTheme.matches ? 'dark' : 'light') : state.themeMode;
}
applyTheme();
systemTheme.addEventListener('change', applyTheme);
const imports = { paths: [], rows: [], kind: 'game', category: '', batch: false, managed: true, working: false, token: 0 };
const launching = new Set();
let overlayDepth = 0;
let dialogMode = '';
let progressTimer;

document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });
const button = (label, glyph, action, opts = {}) =>
  `<button type="button" class="button ${opts.class || ''}" data-go="${action}" ${opts.id ? `data-id="${attribute(opts.id)}"` : ''} ${opts.disabled ? 'disabled' : ''}>${glyph ? icon(glyph) : ''}${esc(label)}</button>`;
const mini = (label, glyph, action, id = '', extra = '') =>
  `<button type="button" class="icon-button ${extra}" title="${attribute(label)}" aria-label="${attribute(label)}" data-go="${action}" data-id="${attribute(id)}">${icon(glyph)}</button>`;
const categoryName = name => {
  const value = name.replace(/^(?:(?:系列|合集)_|(?:Series|Collection) - )/, '');
  const defaults = { Uncategorized: '未分类', Utilities: '辅助工具' };
  return t(Object.hasOwn(defaults, value) ? defaults[value] : value);
};
const item = id => state.items.find(entry => entry.id === id);
const meta = row => row.metadata || {};
const titleOf = row => row.displayTitles?.[locale.language] || row.displayTitle || row.title;
const compareTitles = (a, b) => collator.compare(titleOf(a), titleOf(b));
const launchable = row => row.launch && row.launchExists;
const reviewLaunch = row => !row.archive && !row.archiveJob && (!launchable(row) || row.review);
const getValue = (row, field) => row.overrides?.includes(field) ? row[field] : row[field] || meta(row)[field] || '';
const scrapeMessage = stage => ({ new: t('未刮削'), review: t('待手动确认'), unmatched: t('未找到匹配'), error: t('来源暂不可用') })[stage] || t('未刮削');
const theme = title => [...title].reduce((sum, char) => sum + char.codePointAt(0), 0) % 7;
function cover(row) {
  const art = row.coverAsset || meta(row);
  return art.cover && (art.artSafe || state.showUnrated) ? api.cover(art.cover) : '';
}
const textFold = text => String(text ?? '').normalize('NFKC').toLocaleLowerCase();

function makers(row) {
  const saved = getValue(row, 'developer');
  return row.overrides?.includes('developer') || saved ? saved.split(/\s+\/\s+/).filter(Boolean) : row.catalog?.makers || [];
}

function tagGroups(row) {
  const { stores = [], twoDFan, ggbases, vndb = [], vndbTagIds } = row.catalog || {};
  return [...stores.map(entry => ({ ...entry, group: 'store' })),
    ...(twoDFan ? [{ ...twoDFan, group: '2dfan' }] : []),
    ...(ggbases ? [{ ...ggbases, group: 'ggbases' }] : []),
    { source: 'VNDB', group: 'vndb', tags: vndb, tagIds: vndbTagIds }].filter(entry => entry.tags?.length);
}

function collectTags(groups) {
  const tags = new Map();
  for (const { group, source = group, tagIds, tags: names } of groups) {
    for (const name of names) {
      const tag = catalogTags.describe(name, String(source).toLowerCase(), locale.language, tagIds?.[name]);
      if (!tag) continue;
      if (!tags.has(tag.key)) tags.set(tag.key, { ...tag, sources: new Set() });
      tags.get(tag.key).sources.add(source);
    }
  }
  return tags;
}

function tagsFor(row) {
  return collectTags(tagGroups(row).filter(entry => !state.tagSource || state.tagSource === entry.group));
}

const hasFilters = () => Boolean(state.maker || state.tagSource || state.tags.size);
const collateNames = (a, b) => collator.compare(a[1], b[1]);
let tagOptions = new Map();

function renderTagMenu() {
  const query = catalogTags.fold($('#tag-search').value);
  const alias = catalogTags.keyFor(query);
  const matches = [...tagOptions].filter(([key, label]) => catalogTags.matches(key, query) || key === alias || catalogTags.fold(label).includes(query));
  $('#tag-options').innerHTML = matches.length ? matches.map(([key, label]) =>
    `<label class="tag-choice"><input type="checkbox" data-tag-option value="${attribute(key)}" ${state.tags.has(key) ? 'checked' : ''}> <span>${esc(label)}</span></label>`).join('') :
    `<p class="hint">${esc(t('没有找到标签'))}</p>`;
}

function renderFilters() {
  const rows = state.items.filter(row => row.kind === 'game' && (!state.category || row.category === state.category));
  const allMakers = new Map(rows.flatMap(row => makers(row).map(name => [textFold(name), name])));
  if (state.maker && state.maker !== '@missing' && !allMakers.has(state.maker)) allMakers.set(state.maker, state.maker);
  const makerHtml = option('', state.maker, t('全部制作方')) + option('@missing', state.maker, t('未标注制作方')) +
    [...allMakers].sort(collateNames).map(([key, label]) => option(key, state.maker, label)).join('');
  const select = $('#maker-filter');
  if (select.dataset.options !== makerHtml) { select.dataset.options = makerHtml; select.innerHTML = makerHtml; }
  select.value = state.maker;
  $('#tag-source').value = state.tagSource;
  const available = rows.flatMap(row => [...tagsFor(row)].map(([key, { label }]) => [key, label]));
  const nextTags = new Map([...new Map(available)].sort(collateNames));
  for (const key of state.tags) {
    if (!nextTags.has(key)) nextTags.set(key, catalogTags.describe(key, '', locale.language)?.label || key);
  }
  const tagsChanged = nextTags.size !== tagOptions.size || [...nextTags].some(([key, label]) => tagOptions.get(key) !== label);
  tagOptions = nextTags;
  if (tagsChanged && $('#tag-picker').open) renderTagMenu();
  $('#clear-filters').hidden = !hasFilters();
  $('#selected-tags').hidden = !state.tags.size;
  $('#selected-tags').innerHTML = [...state.tags].map(key => button(tagOptions.get(key), 'close', 'remove-tag', { id: key, class: 'filter-chip' })).join('');
}

function releaseDate(row) {
  const value = String(getValue(row, 'release')).normalize('NFKC').replace(/\s+/g, '')
    .replace(/[年月/.]/g, '-').replace(/[日-]$/, '');
  const match = value.match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (!year || (match[2] && (month < 1 || month > 12)) ||
    (match[3] && (day < 1 || day > new Date(year, month, 0).getDate()))) return null;
  return {
    key: year * 10000 + (month || 0) * 100 + (day || 0),
    label: match.slice(1).filter(Boolean).map(part => part.padStart(2, '0')).join('-')
  };
}

function nav() {
  const games = state.items.filter(row => row.kind === 'game');
  const counts = {
    all: games.length, recent: state.items.filter(row => row.lastLaunch).length,
    favorites: state.items.filter(row => row.favorite).length, tools: state.items.length - games.length,
    pending: games.filter(row => !row.metadata).length, review: state.items.filter(reviewLaunch).length
  };
  const groupLink = key => {
    const [, title, , glyph] = sections[key];
    const name = { all: t('全部游戏'), recent: t('最近启动'), favorites: t('收藏'), tools: t('工具'), pending: t('待补资料'), review: t('待核对入口') }[key];
    const selected = state.section === key && !state.category;
    return `<button class="navrow ${selected ? 'active' : ''}" data-section="${key}" ${selected ? 'aria-current="page"' : ''}>${icon(glyph)}<span class="nav-name">${name || t(title)}</span><span class="nav-count">${counts[key]}</span></button>`;
  };
  const categories = state.categories.filter(name => !['Utilities', '辅助工具'].includes(name) || state.items.some(row => row.category === name && row.kind === 'game'));
  $('#nav').innerHTML = `
    <div class="nav-section"><div class="nav-heading">${esc(t('我的库'))}</div><nav class="navlist" aria-label="${attribute(t('我的库'))}">${['all', 'recent', 'favorites', 'tools'].map(groupLink).join('')}</nav></div>
    <div class="nav-section"><div class="nav-heading">${esc(t('库维护'))}</div><nav class="navlist" aria-label="${attribute(t('库维护'))}">${['pending', 'review'].map(groupLink).join('')}</nav></div>
    <div class="nav-section"><div class="nav-heading">${t('分类列表')} ${mini(t('管理分类'), 'plus', 'categories')}</div><nav class="navlist" aria-label="${attribute(t('分类列表'))}">${categories.map(name => {
      const selected = state.category === name;
      return `<button class="navrow ${selected ? 'active' : ''}" data-category="${attribute(name)}" title="${attribute(name)}" ${selected ? 'aria-current="page"' : ''}><span class="nav-dot"></span><span class="nav-name">${esc(categoryName(name))}</span><span class="nav-count">${state.items.filter(row => row.category === name).length}</span></button>`;
    }).join('')}</nav></div>`;
}

function visible() {
  const tokens = textFold(search.value).trim().split(/\s+/).filter(Boolean);
  let rows = state.items;
  if (state.category) rows = rows.filter(row => row.category === state.category);
  else if (state.section === 'tools') rows = rows.filter(row => row.kind === 'tool');
  else if (state.section === 'favorites') rows = rows.filter(row => row.favorite);
  else if (state.section === 'recent') rows = rows.filter(row => row.lastLaunch);
  else if (state.section === 'pending') rows = rows.filter(row => row.kind === 'game' && !row.metadata);
  else if (state.section === 'review') rows = rows.filter(reviewLaunch);
  else if (!tokens.length) rows = rows.filter(row => row.kind === 'game');
  if (tokens.length) rows = rows.filter(row => {
    const text = textFold([row.title, row.original, row.category, ...makers(row), ...(row.catalog?.aliases || []),
      meta(row).title, ...Object.values(meta(row).localizedTitles || {}), ...(meta(row).aliases || []), row.version, row.notes, row.launch].join(' '));
    return tokens.every(token => text.includes(token));
  });
  if (state.section !== 'tools' && hasFilters()) rows = rows.filter(row => {
    if (row.kind !== 'game') return false;
    const names = makers(row).map(textFold);
    if (state.maker === '@missing' && names.length) return false;
    if (state.maker && state.maker !== '@missing' && !names.includes(state.maker)) return false;
    if (!state.tags.size && !state.tagSource) return true;
    const tags = tagsFor(row);
    return tags.size && [...state.tags].every(key => tags.has(key));
  });
  const sort = state.section === 'recent' && state.sort === 'alpha' ? 'recent' : state.sort;
  const direction = state.section === 'recent' && state.sort === 'alpha' ? 'desc' : state.direction;
  const order = direction === 'desc' ? -1 : 1;
  if (sort === 'release') {
    return rows.map(row => ({ row, release: releaseDate(row) })).sort((a, b) => {
      if (Boolean(a.release) !== Boolean(b.release)) return a.release ? -1 : 1;
      return ((a.release?.key || 0) - (b.release?.key || 0)) * order || compareTitles(a.row, b.row);
    }).map(entry => entry.row);
  }
  return [...rows].sort((a, b) => {
    const field = sort === 'added' ? 'addedAt' : 'lastLaunch';
    if (sort === 'recent' && Boolean(a.lastLaunch) !== Boolean(b.lastLaunch)) return a.lastLaunch ? -1 : 1;
    const primary = sort === 'alpha' ? compareTitles(a, b) : String(a[field] || '').localeCompare(b[field] || '');
    return primary * order || compareTitles(a, b);
  });
}

function cardArt(row, lazy = true) {
  const image = cover(row);
  const name = titleOf(row);
  const letters = [...name.replace(/^[^\p{L}\p{N}]*/u, '')].slice(0, /\p{Script=Latin}/u.test(name[0]) ? 3 : 2).join('');
  return `<div class="card-art theme-${theme(name)}">
  <div class="fallback-symbol"></div>${row.kind === 'tool' ? `<span class="small-tool">${icon('tool')}</span>` : `<span class="fallback-glyph" aria-hidden="true">${esc(letters)}</span>`}
  ${image ? `<img ${lazy ? 'loading="lazy"' : ''} src="${attribute(image)}" alt="" decoding="async">` : ''}</div>`;
}

function hero() {
  if (state.category || state.section !== 'all' || search.value.trim() || hasFilters()) return '';
  const games = state.items.filter(row => row.kind === 'game');
  if (!games.length) return '';
  const latest = games.filter(row => row.lastLaunch && cover(row)).sort((a, b) => b.lastLaunch.localeCompare(a.lastLaunch))[0];
  const featured = latest || games.find(row => cover(row) && titleOf(row).length < 27);
  if (featured) {
    const dev = getValue(featured, 'developer');
    const info = [...new Set([categoryName(featured.category), dev, getValue(featured, 'release')].filter(Boolean))].join(' · ');
    return `<div class="hero"><div class="hero-art"><img src="${attribute(cover(featured))}" alt="" decoding="async"></div>
      <div class="hero-content"><div class="hero-label">${latest ? t('上次启动') : t('库中精选')}</div><h2>${esc(titleOf(featured))}</h2><p>${esc(info)}</p>
      <div class="hero-buttons">${launchable(featured) ? button(t('启动游戏'), 'play', 'start', { id: featured.id, class: 'primary' }) : ''}${button(t('查看详情'), 'info', 'detail', { id: featured.id, class: 'ghost' })}</div></div>
      <span class="hero-tag">${esc(t(meta(featured).source || '本地'))}</span></div>`;
  }
  return `<div class="hero"><div class="hero-art"><div class="hero-etching"></div></div><div class="hero-content"><div class="hero-label">${esc(t('本地收藏'))}</div><h2>${t('{count} 个游戏', { count: games.length })}</h2><p>${t('{count} 个工具', { count: state.items.length - games.length })} · ${t('{count} 个游戏已匹配在线资料', { count: games.filter(row => row.metadata).length })}</p><div class="hero-buttons">${button(t('查找游戏资料'), 'spark', 'scrape-batch', { class: 'primary', disabled: state.scraping })}</div></div></div>`;
}

function card(row) {
  const name = titleOf(row);
  const showingRelease = state.sort === 'release' && row.kind === 'game';
  const note = showingRelease ? releaseDate(row)?.label || t('日期未录入') : row.archiveJob || row.archive ? t('已归档') : !row.folderExists ? t('路径失效') : !launchable(row) ? t('无入口') : row.review ? t('入口待核对') : state.section === 'pending' ? scrapeMessage(row.scrape) : state.sort === 'recent' || state.section === 'recent' ? (row.lastLaunch ? date(row.lastLaunch) : t('未启动')) : state.sort === 'added' ? date(row.addedAt) : (getValue(row, 'release').match(/^\d{4}/)?.[0] || row.version || '');
  return `<article class="card">
    <button class="card-hit" data-go="detail" data-id="${attribute(row.id)}" aria-label="${attribute(t('查看详情 · {title}', { title: name }))}" title="${attribute(name)}"></button>
    ${cardArt(row)}<div class="card-body"><h3 class="card-name">${esc(name)}</h3>
    <div class="card-meta"><span>${esc(getValue(row, 'developer') || categoryName(row.category))}</span><span class="${!showingRelease && reviewLaunch(row) ? 'state-warn' : ''}">${esc(note)}</span></div></div>
    <div class="card-actions">${launchable(row) ? mini(t('启动'), 'play', 'start', row.id) : ''}${mini(row.favorite ? t('移除收藏') : t('收藏'), 'star', 'favorite', row.id, row.favorite ? 'starred' : '')}</div>
  </article>`;
}

function render() {
  const [header, label, kicker] = sections[state.section];
  const name = state.category ? categoryName(state.category) : t(header);
  $('#location').textContent = state.root;
  $('#breadcrumb').innerHTML = `<span>${esc(t('本地收藏'))}</span><span class="slash">/</span><strong>${esc(state.category ? name : state.section === 'all' ? t('游戏库') : name)}</strong>`;
  $('#section-title').textContent = name;
  $('#section-kicker').textContent = locale.language === 'en'
    ? (state.category ? 'COLLECTION' : kicker)
    : (state.category ? '分类' : '本地收藏');
  $('#library-filters').hidden = state.section === 'tools';
  if (state.section !== 'tools') renderFilters();
  $('#hero').innerHTML = hero();
  const count = visible();
  $('#list-title').textContent = search.value.trim() ? t('搜索结果') : state.category ? t('分类条目') : t(label);
  $('#result-count').textContent = t('{count} 项', { count: count.length });
  $('#sort').value = state.section === 'recent' && state.sort === 'alpha' ? 'recent' : state.sort;
  const direction = state.section === 'recent' && state.sort === 'alpha' ? 'desc' : state.direction;
  const order = $('[data-go="direction"]');
  order.innerHTML = icon(direction === 'asc' ? 'arrow-up' : 'arrow-down');
  order.title = direction === 'asc' ? t('当前升序，点击切换') : t('当前降序，点击切换');
  document.querySelectorAll('[data-view]').forEach(el => el.setAttribute('aria-pressed', el.dataset.view === state.view));
  $('#items').classList.toggle('list', state.view === 'list');
  const pending = state.section === 'pending' && !search.value.trim() && count.length;
  $('#items').innerHTML = (pending ? `<div class="pending-bar">${button(state.scraping ? t('正在刮削…') : t('批量刮削'), 'spark', 'scrape-batch', { disabled: state.scraping })}<span>${esc(t('自动应用高置信度结果，其他候选可在详情中选择。'))}</span></div>` : '') +
    (count.length ? count.map(card).join('') :
      `<div class="empty">${icon(search.value || hasFilters() ? 'search' : sections[state.section][3])}<h3>${search.value || hasFilters() ? t('找不到符合条件的条目') : t('这里还没有条目')}</h3>
        <p>${search.value ? t('换个搜索词，或回到全部游戏搜索整个库。') : state.section === 'favorites' ? t('点击游戏卡片上的星标，将它加入收藏。') : state.section === 'recent' ? t('在 Trove 里启动游戏后，这里会显示最近记录。') : ''}</p>
        ${hasFilters() ? button(t('清除筛选'), 'close', 'clear-filters') : ''}${search.value ? button(t('清空搜索'), 'close', 'clear-search') : !hasFilters() && (state.section === 'all' || state.category) ? button(t('快捷导入'), 'plus', 'import') : ''}</div>`);
}

async function refresh({ prefs = false, draw = true } = {}) {
  const result = await api.state();
  const { preferences, ...other } = result;
  Object.assign(state, other);
  if (prefs) {
    Object.assign(state, preferences);
    applyTheme();
    applyLocale();
    api.nativeTheme?.(state.themeMode)?.catch(error => notify(errorText(error), true));
  }
  if (state.category && !state.categories.includes(state.category)) state.category = '';
  if (draw) { nav(); render(); }
}

function changeView(section, category = '') {
  state.section = section;
  state.category = category;
  search.value = '';
  nav();
  render();
  main.scrollTop = 0;
}

function notify(message, failure = false, undoId = '') {
  const el = document.createElement('div');
  el.className = 'toast' + (failure ? ' error' : '');
  el.innerHTML = icon(failure ? 'info' : 'check') + `<span>${esc(message)}</span>` + (undoId ? button(t('撤销'), '', 'restore', { id: undoId }) : '');
  $('#toasts').append(el);
  setTimeout(() => el.remove(), undoId ? 10000 : 4900);
}

function errorText(error) {
  return locale.message(String(error?.message || error).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
}

function modal(title, body, foot = '', { mode = '', wide = false } = {}) {
  dialogMode = mode;
  dialog.classList.toggle('wide', wide);
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2>${mini(t('关闭'), 'close', 'close')}</div><div class="dialog-content">${body}</div>${foot ? `<div class="dialog-foot">${foot}</div>` : ''}`;
  if (!dialog.open) dialog.showModal();
}

const pair = (label, value) => `<dt>${esc(label)}</dt><dd>${esc(value || '—')}</dd>`;
function detail(row) {
  if (!row) return;
  const metadata = meta(row);
  const sourceName = [metadata.source && t(metadata.source), metadata.ref && t(metadata.ref)].filter(Boolean).join(' · ');
  const source = metadata.url ? `<dt>${esc(t('资料来源'))}</dt><dd>${button(sourceName, 'external', 'source-open', { id: row.id, class: 'ghost' })}</dd>` :
    sourceName ? pair(t('资料来源'), sourceName) : row.kind === 'game' ? pair(t('资料状态'), scrapeMessage(row.scrape)) : '';
  const description = getValue(row, 'description');
  const groups = tagGroups(row);
  const tags = [...collectTags(groups).values()].sort((a, b) => collator.compare(a.label, b.label)).map(({ key, label, sources }) =>
    `<button class="filter-chip" data-go="filter-detail-tag" data-id="${attribute(key)}" title="${attribute([...sources].join(', '))}">${esc(label)}</button>`).join('');
  const sources = groups.map(entry => entry.ref
    ? `<button class="source-link" data-go="catalog-source" data-id="${attribute(row.id)}" data-ref="${attribute(entry.ref)}">${esc(entry.source)} ${icon('external')}</button>`
    : `<span>${esc(entry.source)}</span>`).join('');
  const labelStatus = { 'login-required': t('当前需登录'), 'source-unavailable': t('请求失败'), 'no-match': t('无可靠匹配'), 'no-verified-tags': t('无可核实标签') };
  const issues = [
    ['2DFan', row.catalog?.twoDFanStatus],
    ['GGBases', row.catalog?.ggbasesStatus]
  ].filter(([, status]) => labelStatus[status]).map(([site, status]) => `${site} · ${labelStatus[status]}`);
  const note = [row.scrapeNote, row.review ? t('检测到多个可能的启动入口，可在编辑中选择。') : '', row.notes, !row.launchExists && row.launch ? t('指定的启动文件已找不到。') : ''].filter(Boolean).map(locale.message).join('\n');
  const offline = row.archive || row.archiveJob;
  const actions = (row.folderExists ? button(t('打开文件夹'), 'folder', 'folder', { id: row.id }) : '') +
    (row.kind === 'game' ? button(t('刮削资料'), 'spark', 'scrape-one', { id: row.id }) : '') +
    button(t('编辑'), 'edit', 'edit', { id: row.id }) +
    button(row.kind === 'game' ? t('启动游戏') : t('启动工具'), 'play', 'start', { id: row.id, class: 'primary', disabled: !launchable(row) || launching.has(row.id) });
  modal(titleOf(row), `<div class="detail-summary">
    ${cardArt(row, false)}<dl>${pair(t('分类'), categoryName(row.category))}${pair(t('所在文件夹'), row.folder)}
    ${pair(t('启动入口'), row.launch)}${pair(t('加入时间'), date(row.addedAt))}${pair(t('最近启动'), row.lastLaunch ? date(row.lastLaunch) + ' · ' + t('{count} 次启动', { count: row.launches }) : t('尚未启动'))}
    ${row.kind === 'game' || makers(row).length ? pair(t('制作方'), makers(row).join(' / ') || t('未标注')) : ''}${getValue(row, 'release') ? pair(t('发行日期'), getValue(row, 'release')) : ''}${row.version ? pair(t('版本'), row.version) : ''}
    ${metadata.rating ? pair(t('VNDB 评分'), (metadata.rating / 10).toFixed(1) + ' / 10') : ''}${source}${row.coverAsset?.credit ? pair(t('封面来源'), t(row.coverAsset.credit)) : ''}</dl></div>
    ${offline ? `<p class="details-note">${esc(t('此条目已归档，请先恢复文件再启动。'))}</p>` : ''}
    ${tags ? `<section class="catalog-tags" aria-label="${attribute(t('作品标签'))}"><div class="catalog-tag-list">${tags}</div>
    <div class="catalog-tag-sources"><span>${esc(t('标签来源'))}</span>${sources}</div></section>` : ''}
    ${issues.length ? `<p class="details-note">${esc(issues.join('　·　'))}</p>` : ''}
    ${description ? `<p class="description">${esc(description)}</p>` : ''}${note && !row.archive ? `<p class="details-note">${esc(note)}</p>` : ''}`,
    `<div class="push inline">${mini(row.favorite ? t('移除收藏') : t('收藏'), 'star', 'favorite', row.id, row.favorite ? 'starred' : '')}${row.archive || row.archiveJob ? '' : mini(t('从库移除'), 'trash', 'confirm-remove', row.id)}</div>
    ${actions}`,
    { mode: 'detail:' + row.id, wide: true });
}

const option = (value, current, label = value) => `<option value="${attribute(value)}" ${value === current ? 'selected' : ''}>${esc(label)}</option>`;
const categoryOptions = active => state.categories.map(name => option(name, active, categoryName(name))).join('');
const field = (label, name, value, attrs = '') => `<label class="field">${esc(label)}<input name="${name}" value="${attribute(value)}" ${attrs}></label>`;
function pathField(label, name, value, type, required = false) {
  return `<label class="field span">${esc(label)}<span class="inline"><input name="${name}" value="${attribute(value)}" ${required ? 'required' : ''}>${button(t('浏览'), 'folder', 'pick-field', { id: name + ':' + type })}</span></label>`;
}
const formError = '<p class="form-error" id="form-error" aria-live="polite"></p>';
function edit(row) {
  const candidateOptions = row.candidates?.filter(x => !/\.(apk|zip|7z|rar|iso)$/i.test(x.path)) || [];
  modal(t('编辑 · {title}', { title: titleOf(row) }), `<form class="form-grid" id="edit-form" data-id="${attribute(row.id)}">
    ${field(t('显示名称'), 'title', titleOf(row), 'required maxlength="180" autofocus')}<label class="field">${esc(t('类型'))}<select name="kind">${option('game', row.kind, t('游戏'))}${option('tool', row.kind, t('工具条目'))}</select></label>
    <label class="field">${esc(t('分类'))}<select name="category">${categoryOptions(row.category)}</select></label>${field(t('开发商'), 'developer', getValue(row, 'developer'))}
    ${pathField(t('所在文件夹'), 'folder', row.folder, 'folder', true)}${pathField(t('启动入口'), 'launch', row.launch, 'file')}
    <label class="field span">${esc(t('检测到的入口'))}<span class="inline"><select id="launch-options"><option value="">${esc(t('选择一个启动文件'))}</option>${candidateOptions.map(v => option(v.path, row.launch, v.name + ' · ' + v.path)).join('')}</select>${button(t('重新检测'), 'refresh', 'refresh-candidates', { id: row.id })}</span></label>
    ${row.review ? `<label class="check span"><input name="confirmLaunch" type="checkbox"> ${esc(t('将当前启动入口标为已核对'))}</label>` : ''}
    ${field(t('启动参数（可空）'), 'args', row.args)}${field(t('发行日期'), 'release', getValue(row, 'release'))}
    ${pathField(t('工作目录（可空）'), 'cwd', row.cwd, 'folder')}
    <label class="field span">${esc(t('简介'))}<textarea name="description">${esc(getValue(row, 'description'))}</textarea></label>
    <label class="field span">${esc(t('个人备注'))}<textarea name="notes">${esc(row.notes)}</textarea></label>
    <button type="submit" hidden></button></form>${formError}`,
    button(t('返回'), '', 'detail', { id: row.id }) + button(t('保存更改'), 'check', 'save-edit', { class: 'primary' }),
    { mode: 'edit', wide: true });
}

function importDialog(paths = []) {
  imports.token++;
  Object.assign(imports, { paths, rows: [], kind: state.section === 'tools' ? 'tool' : 'game', category: state.category, batch: false, managed: true });
  modal(t('快捷导入'), `<div class="import-drop">${icon('upload')}<strong>${esc(t('拖放文件夹、启动文件或快捷方式'))}</strong>
    <div class="inline">${button(t('选取文件夹'), 'folder', 'pick-import', { id: 'folder' })}${button(t('选取文件'), '', 'pick-import', { id: 'bulk' })}</div></div>
    <div class="form-grid"><label class="field">${esc(t('类型'))}<select id="import-kind">${option('game', imports.kind, t('游戏'))}${option('tool', imports.kind, t('工具条目'))}</select></label>
    <label class="field">${esc(t('分类'))}<select id="import-category"><option value="">${esc(t('默认分类'))}</option>${categoryOptions(imports.category)}</select></label>
    <label class="check span"><input id="import-managed" type="checkbox" checked> ${esc(t('搬入分类目录'))}</label>
    <label class="check span"><input id="import-batch" type="checkbox"> ${esc(t('将所选文件夹的每个一级子文件夹分别导入'))}</label>
    <label class="field span">${esc(t('粘贴路径'))}<span class="inline"><input id="paste-path" placeholder="C:\\Games\\My Game">${button(t('检查路径'), '', 'paste-import')}</span></label></div>
    <div class="mini-list" id="import-preview"></div>${formError}`,
    `<div class="push">${button(t('扫描现有库'), 'refresh', 'rescan')}</div>${button(t('取消'), '', 'close')}${button(t('导入所选'), 'check', 'commit-import', { class: 'primary', disabled: true })}`,
    { mode: 'import', wide: true });
  if (paths.length) previewImport().catch(showFormError);
}

function showFormError(error) {
  const slot = $('#form-error');
  if (slot) slot.textContent = errorText(error);
  else notify(errorText(error), true);
}

function showImports() {
  $('#import-preview').innerHTML = imports.rows.map((row, index) => {
    const detail = row.existingId ? t('已在库中') : row.needsFolder ? t('请选取此游戏的文件夹以搬入整套文件。') :
      imports.managed ? t('收录位置 · {path}', { path: row.destination }) : row.launch || (row.note && locale.message(row.note)) || row.folder;
    const duplicate = row.matches.length ? `<div class="import-conflict">
      <div><strong>${esc(t('可能是同一作品'))}</strong>${row.matches.map(match => `<small>${esc([titleOf(match), match.version, match.folder].filter(Boolean).join(' · '))}</small>`).join('')}</div>
      <label class="field">${esc(t('重复项处理'))}<select class="import-version" aria-label="${attribute(t('重复项处理'))}">
        ${option('', '', t('选择保留的版本'))}
        ${row.matches.every(match => match.canReplace) ? option('new', '', t('保留新版')) : ''}
        ${option('old', '', t('保留旧版'))}${option('both', '', t('两份都保留'))}
      </select></label></div>` : '';
    return `<div class="mini-row import-row"><div class="import-summary"><label class="check">
      <input type="checkbox" class="import-choice" value="${index}" ${row.existingId || row.needsFolder ? 'disabled' : 'checked'}>
      <span><strong>${esc([row.title, row.version].filter(Boolean).join(' · '))}</strong><small>${esc(detail)}</small></span></label>
      ${row.existingId ? button(t('查看'), '', 'detail', { id: row.existingId }) : ''}</div>${duplicate}</div>`;
  }).join('');
  updateImportButton();
}

function updateImportButton() {
  const checked = [...document.querySelectorAll('.import-choice:checked')];
  $('[data-go="commit-import"]').disabled = !checked.length || checked.some(box => {
    const choice = box.closest('.import-row').querySelector('.import-version');
    return choice && !choice.value;
  });
}

async function previewImport() {
  const token = ++imports.token;
  imports.kind = $('#import-kind').value;
  imports.category = $('#import-category').value;
  imports.batch = $('#import-batch').checked;
  imports.managed = $('#import-managed').checked;
  imports.rows = [];
  showImports();
  $('#form-error').textContent = '';
  if (!imports.paths.length) return;
  $('#import-preview').innerHTML = `<p class="hint">${esc(t('正在检查启动入口…'))}</p>`;
  const rows = await api.preview(imports.paths, imports.kind, imports.category, imports.batch, imports.managed);
  if (dialogMode !== 'import' || token !== imports.token) return;
  imports.rows = rows;
  showImports();
  if (!rows.length) $('#import-preview').innerHTML = `<p class="hint">${esc(t('没有找到可导入的一级子文件夹。'))}</p>`;
}

function categories() {
  modal(t('管理分类'), `<form class="inline" id="category-form"><input class="text-input" name="name" required maxlength="70" placeholder="${attribute(t('新分类名称'))}" aria-label="${attribute(t('新分类名称'))}"><button type="submit" class="button primary">${icon('plus')}${t('添加')}</button></form>${formError}
    <div class="mini-list">${state.categories.map(name => `<div class="mini-row"><span><strong>${esc(categoryName(name))}</strong><small>${t('{count} 项', { count: state.items.filter(row => row.category === name).length })}</small></span>
    ${['Uncategorized', '未分类'].includes(name) ? '' : `<div class="inline">${mini(t('重命名 {name}', { name: categoryName(name) }), 'edit', 'rename-category', name)}${mini(t('删除分类 {name}', { name: categoryName(name) }), 'trash', 'delete-category', name)}</div>`}</div>`).join('')}</div>`,
    button(t('完成'), '', 'close'), { mode: 'categories' });
}

function categoryChange(name, removing) {
  modal(removing ? t('删除分类') : t('重命名分类'), `<form id="category-change-form" data-id="${attribute(name)}">${removing ? `<p class="hint">${esc(t('删除「{name}」后，其中的条目会移到「未分类」。', { name: categoryName(name) }))}</p>` : field(t('新名称'), 'name', name, 'required maxlength="70"')}<button type="submit" hidden></button></form>${formError}`,
    button(t('返回'), '', 'categories') + button(removing ? t('删除分类') : t('保存名称'), removing ? 'trash' : 'check', 'save-category', { class: removing ? 'danger' : 'primary' }),
    { mode: 'category-change' });
}

function scrapeDialog(row) {
  const savedSource = meta(row).source;
  const source = ['VNDB', 'DLsite', 'Steam'].includes(savedSource) ? savedSource : (/^RPG/i.test(row.category) ? 'DLsite' : 'VNDB');
  modal(t('刮削资料 · {title}', { title: titleOf(row) }), `<form id="scrape-form" data-id="${attribute(row.id)}" class="form-grid">
      <label class="field">${esc(t('来源'))}<select name="source">${['VNDB', 'DLsite', 'Steam'].map(name => option(name, source)).join('')}</select></label>
      <label class="field">${esc(t('作品名、来源链接或作品编号'))}<input name="query" value="${attribute(meta(row).localizedTitles?.original || row.title)}" maxlength="180" required></label>
      <div class="span"><button type="submit" class="button primary">${icon('search')}${t('查找候选')}</button></div></form>
      <div class="mini-list" id="scrape-results"></div>${formError}`,
    button(t('返回详情'), '', 'detail', { id: row.id }), { mode: 'scrape', wide: true });
}

function settings() {
  modal(t('设置'), `
    <div class="settings-row"><div><h3>${t('语言')}</h3></div><select id="language-mode" class="theme-select" aria-label="${attribute(t('语言'))}">${[['system', '跟随系统'], ['en', '英语'], ['zh-CN', '简体中文']].map(([mode, label]) => option(mode, state.languageMode, t(label))).join('')}</select></div>
    <div class="settings-row"><div><h3>${esc(t('外观'))}</h3></div><select id="theme-mode" class="theme-select" aria-label="${attribute(t('外观'))}">${[['system', t('跟随系统')], ['light', t('白天')], ['dark', t('黑夜')]].map(([mode, label]) => option(mode, state.themeMode, label)).join('')}</select></div>
    <div class="settings-row"><div><h3>${esc(t('扫描现有目录'))}</h3><p class="hint">${esc(state.root)}</p></div>${button(t('重新扫描'), 'refresh', 'rescan')}</div>
    <div class="settings-row"><div><h3>${esc(t('游戏在线资料'))}</h3><p class="hint">${esc(t('搜索 VNDB 和 DLsite，补齐标题对应的资料。'))}</p></div>${button(state.scraping ? t('正在刮削…') : t('批量刮削'), 'spark', 'scrape-batch', { disabled: state.scraping })}</div>
    <div class="settings-row"><div><h3>${esc(t('作品名称'))}</h3><p class="hint">${esc(t('获取已有游戏的原名及各语言标题。'))}</p></div>${button(state.refreshingTitles ? t('正在更新…') : t('更新作品名称'), 'refresh', 'title-refresh', { disabled: state.refreshingTitles })}</div>
    <div class="settings-row"><div><h3>${esc(t('制作方与标签'))}</h3><p class="hint">${esc(t('更新商店、2DFan、GGBases 和 VNDB 标签。'))}</p></div>${button(state.cataloguing ? t('正在更新…') : t('更新标签'), 'refresh', 'catalog-batch', { disabled: state.cataloguing })}</div>
    <div class="settings-row"><div><h3>${esc(t('标签译表'))}</h3><p class="hint">${esc(t('检查最新译名，继续使用已缓存的译表。'))}</p></div>${button(state.refreshingTranslations ? t('正在更新…') : t('更新译表'), 'refresh', 'tag-translation-refresh', { disabled: state.refreshingTranslations })}</div>
    <div class="settings-row"><div><h3>${esc(t('未分级或成人封面'))}</h3><p class="hint">${esc(t('关闭时使用图案占位。'))}</p></div><label class="check"><input id="show-unrated" type="checkbox" ${state.showUnrated ? 'checked' : ''}> ${esc(t('显示封面'))}</label></div>
    <div class="settings-row"><div><h3>${esc(t('键盘快捷键'))}</h3><p class="hint">${esc(t('聚焦搜索与打开导入。'))}</p></div><div class="inline"><kbd>Ctrl K</kbd><kbd>Ctrl I</kbd></div></div>`,
    button(t('完成'), '', 'close'), { mode: 'settings' });
}

async function preference(patch) {
  Object.assign(state, patch);
  if (patch.languageMode) {
    applyLocale();
    nav();
    if ($('#tag-picker').open) renderTagMenu();
    if (dialogMode === 'settings') {
      settings();
      $('#language-mode').focus();
    }
  }
  if (patch.themeMode) {
    applyTheme();
    await api.nativeTheme?.(state.themeMode);
  }
  render();
  await api.preferences(patch);
}

async function start(id) {
  if (launching.has(id)) return;
  launching.add(id);
  for (const el of document.querySelectorAll(`[data-go="start"][data-id="${id}"]`)) el.disabled = true;
  try {
    await api.start(id);
    await refresh();
    notify(t('已启动 {title}', { title: titleOf(item(id)) }));
    if (dialogMode === 'detail:' + id) detail(item(id));
  } finally {
    launching.delete(id);
    for (const el of document.querySelectorAll(`[data-go="start"][data-id="${id}"]`)) el.disabled = false;
  }
}

async function scrapeAll() {
  if (state.scraping) return;
  state.scraping = true;
  if (dialog.open) dialog.close();
  changeView('pending');
  $('#progress').hidden = false;
  $('#progress').textContent = t('正在查找缺少的游戏资料…');
  try {
    const result = await api['metadata-batch']();
    notify(t('匹配 {matched} 项 · 待核对 {review} 项 · 未命中 {unmatched} 项 · 请求失败 {error} 项', result) + (result.rateLimited ? ' · ' + t('来源已限流') : ''));
  } finally {
    $('#progress').hidden = true;
    await refresh();
  }
}
api.onProgress(info => {
  $('#progress').hidden = false;
  $('#progress').innerHTML = `<progress value="${info.done}" max="${info.total}"></progress>${info.done} / ${info.total} · ${t('已匹配 {count} 项', { count: info.matched })} · ${esc(info.title)}`;
  if (!progressTimer) progressTimer = setTimeout(() => { progressTimer = null; refresh().catch(error => notify(errorText(error), true)); }, 1400);
});

api.onCatalogProgress(info => {
  const progress = $('#progress');
  progress.hidden = false;
  progress.textContent = `${t('制作方与标签')} ${info.done} / ${info.total} · ${info.title}`;
});

async function updateCatalog() {
  if (state.cataloguing) return;
  state.cataloguing = true;
  dialog.close();
  $('#progress').hidden = false;
  $('#progress').textContent = t('正在查找制作方与标签…');
  try {
    const result = await api['catalog-batch']();
    notify(t('制作方 {makers} 项 · 商店 {store} 项 · 2DFan {twoDFan} 项 · GGBases {ggbases} 项', result));
  } finally {
    $('#progress').hidden = true;
    await refresh();
  }
}

function applyTagTranslations(dictionary) {
  catalogTags.install(dictionary);
  state.tags = new Set([...state.tags].map(catalogTags.keyFor));
  render();
  if (dialogMode.startsWith('detail:')) detail(item(dialogMode.slice('detail:'.length)));
}

async function refreshTagTranslations(force = false) {
  if (state.refreshingTranslations) return;
  state.refreshingTranslations = true;
  if (force && dialogMode === 'settings') settings();
  try {
    const dictionary = await api['tag-translations'](force);
    applyTagTranslations(dictionary);
    if (force) {
      if (dictionary.unavailable.length) notify(t('暂时无法更新这些译表：{sources}', { sources: dictionary.unavailable.join(', ') }), true);
      else notify(t('已更新标签译表'));
    }
  } finally {
    state.refreshingTranslations = false;
    if (dialogMode === 'settings') settings();
  }
}

async function refreshTitles() {
  if (state.refreshingTitles) return;
  state.refreshingTitles = true;
  if (dialogMode === 'settings') settings();
  try {
    const result = await api['title-refresh']();
    await refresh();
    const issues = result.unavailable.length ? ' · ' + t('暂时无法完整访问 {sources}', { sources: result.unavailable.join(', ') }) : '';
    notify(t('已更新 {count} 项作品名称', { count: result.updated }) + issues, Boolean(issues));
  } finally {
    state.refreshingTitles = false;
    if (dialogMode === 'settings') settings();
  }
}

const actions = {
  import: () => importDialog(),
  detail: id => detail(item(id)),
  start,
  edit: id => edit(item(id)),
  folder: id => api.folder(id),
  'source-open': id => api['source-open'](id),
  'catalog-source': (id, node) => api['source-open'](id, node.dataset.ref),
  'catalog-batch': updateCatalog,
  'tag-translation-refresh': () => refreshTagTranslations(true),
  'title-refresh': refreshTitles,
  'clear-filters': () => { state.maker = ''; state.tagSource = ''; state.tags.clear(); render(); if ($('#tag-picker').open) renderTagMenu(); },
  'remove-tag': key => { state.tags.delete(key); render(); if ($('#tag-picker').open) renderTagMenu(); },
  'filter-detail-tag': key => {
    state.tagSource = '';
    state.tags = new Set([key]);
    dialog.close();
    changeView('all');
  },
  'clear-search': () => { search.value = ''; search.focus(); render(); },
  close: () => dialog.close(),
  settings,
  direction: () => {
    const sort = $('#sort').value;
    const direction = sort === state.sort ? state.direction : 'desc';
    return preference({ sort, direction: direction === 'asc' ? 'desc' : 'asc' });
  },
  favorite: async id => {
    const current = item(id);
    await api.edit(id, { favorite: !current.favorite });
    await refresh();
    if (dialogMode === 'detail:' + id) detail(item(id));
  },
  categories,
  'rename-category': name => categoryChange(name, false),
  'delete-category': name => categoryChange(name, true),
  'save-category': () => $('#category-change-form').requestSubmit(),
  'confirm-remove': id => modal(t('从库移除'), `<p class="hint">${esc(t('将「{title}」从 Trove 库移除，磁盘上的游戏和存档会保留。', { title: titleOf(item(id)) }))}</p>`,
    button(t('返回'), '', 'detail', { id }) + button(t('移除条目'), 'trash', 'remove', { id, class: 'danger' }), { mode: 'remove' }),
  remove: async id => {
    await api.remove(id);
    dialog.close();
    await refresh();
    notify(t('已从库中移除'), false, id);
  },
  restore: async (id, node) => {
    await api.restore(id);
    node.closest('.toast').remove();
    await refresh();
    notify(t('已恢复条目'));
  },
  'save-edit': () => $('#edit-form').requestSubmit(),
  'pick-field': async id => {
    const [name, type] = id.split(':');
    const field = $('#edit-form').elements[name];
    const [selected] = await api.pick(type, field.value || $('#edit-form').elements.folder.value);
    if (selected && field.isConnected) field.value = selected;
  },
  'refresh-candidates': async id => {
    const choices = await api.candidates(id, $('#edit-form').elements.folder.value);
    if (!$('#launch-options')) return;
    $('#launch-options').innerHTML = `<option value="">${esc(t('选择一个启动文件'))}</option>` +
      choices.filter(x => !/\.(apk|zip|7z|rar|iso)$/i.test(x.path)).map(v => option(v.path, '', v.name + ' · ' + v.path)).join('');
  },
  'pick-import': async type => {
    const selected = await api.pick(type, state.root);
    if (!selected.length || dialogMode !== 'import') return;
    imports.paths = selected;
    await previewImport();
  },
  'paste-import': async () => {
    const s = $('#paste-path').value.trim().replace(/^"(.*)"$/, '$1');
    if (!s) return;
    imports.paths = [s];
    await previewImport();
  },
  'commit-import': async () => {
    const selected = [...document.querySelectorAll('.import-choice:checked')].map(el => {
      const row = imports.rows[Number(el.value)];
      return {
        key: row.identity || row.folder, matches: row.matches.map(match => match.id),
        choice: el.closest('.import-row').querySelector('.import-version')?.value || ''
      };
    });
    const node = $('[data-go="commit-import"]');
    const controls = [...dialog.querySelectorAll('input:not(:disabled), select:not(:disabled), button:not(:disabled)')];
    imports.working = true;
    const label = node.innerHTML;
    node.textContent = t('正在收录文件，请稍候。');
    for (const control of controls) control.disabled = true;
    let result;
    try {
      result = await api.import(imports.paths, imports.kind, imports.category, imports.batch, selected, imports.managed);
    } finally {
      imports.working = false;
      node.innerHTML = label;
      for (const control of controls) control.disabled = false;
    }
    dialog.close();
    await refresh();
    const summary = t('已导入 {count} 项', { count: result.added.length }) +
      (result.skipped ? ' · ' + t('保留旧版 {count} 项', { count: result.skipped }) : '');
    const issues = [...result.failed.map(issue => issue.title + ' · ' + errorText(issue.message)), ...result.warnings.map(errorText)];
    if (issues.length || result.backups.length) {
      const messages = [...issues, ...result.backups.map(path => t('旧版备份 · {path}', { path }))];
      modal(t('导入结果'), `<p class="hint">${esc(summary)}</p><div class="mini-list">${messages.map(message => `<p class="mini-row">${esc(message)}</p>`).join('')}</div>`,
        button(t('完成'), '', 'close'));
    } else if (result.added.length === 1) detail(item(result.added[0].id));
    else if (result.added.length) {
      changeView(imports.kind === 'tool' ? 'tools' : 'all', imports.category);
      await preference({ sort: 'added', direction: 'desc' });
    }
    if (!issues.length) notify(summary);
  },
  rescan: async () => {
    const result = await api.rescan();
    await refresh();
    notify(t('扫描完成 · 新增 {count} 项', { count: result.added }) + (result.ignored ? ' · ' + t('已排除 {count} 项', { count: result.ignored }) : ''));
  },
  'scrape-one': id => scrapeDialog(item(id)),
  'scrape-batch': scrapeAll,
  'apply-metadata': async (ref, node) => {
    const { row, source, url } = node.dataset;
    node.disabled = true;
    try {
      await api['metadata-apply'](row, source, ref, url);
      await refresh();
      detail(item(row));
      notify(t('已更新游戏资料'));
    } finally { node.disabled = false; }
  }
};

document.addEventListener('click', async event => {
  const node = event.target.closest('button');
  if (!node) return;
  try {
    if (node.dataset.section) changeView(node.dataset.section);
    if (node.dataset.category) changeView('all', node.dataset.category);
    if (node.dataset.view) await preference({ view: node.dataset.view });
    if (actions[node.dataset.go]) await actions[node.dataset.go](node.dataset.id, node);
  } catch (error) { if (dialog.open && $('#form-error')) showFormError(error); else notify(errorText(error), true); }
});

document.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.target;
  const values = Object.fromEntries(new FormData(form));
  const id = form.dataset.id;
  try {
    if ($('#form-error')) $('#form-error').textContent = '';
    if (form.id === 'edit-form') {
      const row = item(id);
      if (values.title === form.elements.title.defaultValue) delete values.title;
      for (const name of ['developer', 'release', 'description']) {
        if (values[name] === getValue(row, name)) delete values[name];
      }
      values.confirmLaunch = values.confirmLaunch === 'on';
      await api.edit(id, values, locale.language);
      await refresh();
      detail(item(id));
      notify(t('已保存更改'));
    }
    if (form.id === 'category-form') { await api['category-add'](values.name); await refresh(); categories(); }
    if (form.id === 'category-change-form') {
      await api['category-change'](id, values.name || '');
      if (state.category === id) state.category = values.name || 'Uncategorized';
      await refresh();
      categories();
    }
    if (form.id === 'scrape-form') {
      const slot = $('#scrape-results');
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      slot.innerHTML = `<p class="hint">${esc(t('正在查找…'))}</p>`;
      try {
        const rows = await api['metadata-search'](values.query, values.source, locale.language);
        if (!slot.isConnected) return;
        slot.innerHTML = rows.length ? rows.map(row => `<div class="mini-row"><div><strong>${esc(row.title)}</strong><small>${esc([row.source, row.ref, row.developer, row.release].filter(Boolean).join(' · '))}</small></div>
          <button class="button" data-go="apply-metadata" data-id="${attribute(row.ref)}" data-row="${attribute(id)}" data-source="${attribute(row.source)}" data-url="${attribute(row.url || '')}">${esc(t('应用'))}</button></div>`).join('') :
          `<p class="hint">${esc(t('没有结果。可以尝试原名、其他来源或直接粘贴作品链接。'))}</p>`;
      } catch (error) { slot.textContent = ''; throw error; }
      finally { submit.disabled = false; }
    }
  } catch (error) { showFormError(error); }
});

document.addEventListener('change', event => {
  const node = event.target;
  let task;
  if (node.id === 'sort') task = preference({ sort: node.value, direction: node.value === 'alpha' ? 'asc' : 'desc' });
  if (node.id === 'show-unrated') task = preference({ showUnrated: node.checked });
  if (node.id === 'language-mode') task = preference({ languageMode: node.value });
  if (node.id === 'theme-mode') task = preference({ themeMode: node.value });
  if (node.id === 'maker-filter') { state.maker = node.value; render(); }
  if (node.id === 'tag-source') { state.tagSource = node.value; state.tags.clear(); render(); }
  if (node.matches('[data-tag-option]')) {
    if (node.checked) state.tags.add(node.value);
    else state.tags.delete(node.value);
    render();
  }
  if (['import-kind', 'import-category', 'import-batch', 'import-managed'].includes(node.id)) task = previewImport();
  if (node.id === 'launch-options' && node.value) $('#edit-form').elements.launch.value = node.value;
  if (node.classList.contains('import-choice') || node.classList.contains('import-version')) updateImportButton();
  task?.catch(showFormError);
});
search.addEventListener('input', () => { render(); main.scrollTop = 0; });
$('#tag-search').addEventListener('input', renderTagMenu);
$('#tag-picker').addEventListener('toggle', event => {
  if (event.target.open) { renderTagMenu(); $('#tag-search').focus(); }
});
document.addEventListener('click', event => {
  if (!event.target.closest('#tag-picker') && !event.target.closest('#selected-tags')) $('#tag-picker').open = false;
});
dialog.addEventListener('close', () => { if (!dialog.open) dialogMode = ''; });
dialog.addEventListener('cancel', event => { if (imports.working) event.preventDefault(); });
dialog.addEventListener('click', event => { if (event.target === dialog && !imports.working) dialog.close(); });
document.addEventListener('keydown', event => {
  if (imports.working) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (dialog.open) dialog.close();
    search.focus(); search.select();
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'i') {
    event.preventDefault();
    importDialog();
  }
  if (event.key === 'Enter' && event.target.id === 'paste-path') actions['paste-import']().catch(showFormError);
});
document.addEventListener('dragenter', event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  overlayDepth++;
  $('#drop-overlay').hidden = false;
});
document.addEventListener('dragover', event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
});
document.addEventListener('dragleave', () => {
  overlayDepth = Math.max(0, overlayDepth - 1);
  if (!overlayDepth) $('#drop-overlay').hidden = true;
});
function dropped(paths) {
  overlayDepth = 0;
  $('#drop-overlay').hidden = true;
  if (!paths.length || imports.working) return;
  if (dialogMode === 'import') { imports.paths = paths; previewImport().catch(showFormError); }
  else importDialog(paths);
}
api.onFileDrop?.(dropped);
document.addEventListener('drop', event => {
  event.preventDefault();
  dropped(api.pathForFile ? [...event.dataTransfer.files].map(file => api.pathForFile(file)).filter(Boolean) : []);
});

window.addEventListener('languagechange', () => {
  if (state.languageMode !== 'system') return;
  applyLocale();
  nav();
  render();
  if (dialogMode === 'settings') settings();
  if (dialogMode.startsWith('detail:')) detail(item(dialogMode.slice('detail:'.length)));
});
api.onWorkspaceBusy(message => notify(locale.message(message), true));
refresh({ prefs: true }).catch(error => notify(errorText(error), true));
api['tag-translations'](false, true)
  .then(applyTagTranslations, () => {})
  .then(() => refreshTagTranslations())
  .catch(() => {});
