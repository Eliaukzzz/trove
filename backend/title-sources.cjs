const { text, marketName, vndbNames, releaseNames } = require('./title-names.cjs');
const { dlsiteWork, dlsitePage, dlsiteProduct } = require('./dlsite.cjs');

const vnTitleFields = 'id,title,alttitle,olang,titles.lang,titles.title,titles.latin,titles.official,titles.main';
const releaseFields = 'id,official,patch,released,languages.lang,languages.title,languages.mtl,vns.id,vns.rtype';
const editionTitleFields = 'id,title,alttitle,languages.lang,languages.title,languages.main,languages.mtl';
const storeLanguages = ['ja', 'zh-CN', 'zh-TW', 'en'];

function batches(values, size) {
  return Array.from({ length: Math.ceil(values.length / size) }, (_, i) => values.slice(i * size, (i + 1) * size));
}

async function kana(request, endpoint, filters, fields, results, page = 1) {
  const response = await request('https://api.vndb.org/kana/' + endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filters, fields, sort: 'id', results, page })
  });
  const payload = await response.json();
  if (!Array.isArray(payload.results)) throw Error('VNDB returned no title records.');
  return payload;
}

async function vndbTitles(ids, preset, request, failed) {
  const result = new Map(preset);
  for (const group of batches(ids.filter(id => !preset.has(id)), 25)) {
    try {
      const filters = group.map(id => ['id', '=', id]);
      const data = await kana(request, 'vn', filters.length === 1 ? filters[0] : ['or', ...filters], vnTitleFields, filters.length);
      for (const row of data.results) result.set(row.id, vndbNames(row));
    } catch { failed.add('VNDB'); }
  }
  const missing = [...result].filter(([, names]) => !names.en || (!names['zh-CN'] && !names['zh-TW'])).map(([id]) => id);
  for (const group of batches(missing, 12)) {
    const linked = group.map(id => ['vn', '=', ['id', '=', id]]);
    const filters = ['and', linked.length === 1 ? linked[0] : ['or', ...linked],
      ['or', ['lang', '=', 'en'], ['lang', '=', 'zh-Hans'], ['lang', '=', 'zh-Hant']]];
    try {
      const releases = [];
      for (let page = 1; page <= 4; page++) {
        const payload = await kana(request, 'release', filters, releaseFields, 100, page);
        releases.push(...payload.results);
        if (!payload.more) break;
      }
      for (const [id, names] of releaseNames(releases, result)) result.set(id, { ...names, ...result.get(id) });
    } catch { failed.add('VNDB'); }
  }
  return result;
}

async function vndbEditionTitles(ids, request, failed) {
  const result = new Map();
  for (const group of batches(ids, 25)) {
    try {
      const filters = group.map(id => ['id', '=', id]);
      const data = await kana(request, 'release', filters.length === 1 ? filters[0] : ['or', ...filters], editionTitleFields, filters.length);
      for (const row of data.results) result.set(row.id, vndbNames(row, row.languages.filter(language => !language.mtl)));
    } catch { failed.add('VNDB'); }
  }
  return result;
}

function storeRef(record) {
  const ref = String(record?.ref || '');
  if (record?.source === 'DLsite' && /^(?:RJ|VJ)\d+$/i.test(ref)) return ['DLsite', ref.toUpperCase()];
  if (record?.source === 'Steam' && /^\d+$/.test(ref)) return ['Steam', ref];
  return [];
}

async function dlsiteTitle(request, ref, language, url) {
  const locale = { ja: 'ja_JP', 'zh-CN': 'zh_CN', 'zh-TW': 'zh_TW', en: 'en_US' }[language];
  let page;
  try { page = await dlsitePage(request, ref, url, locale); }
  catch (error) { if (/HTTP 429/.test(error.message)) throw error; }
  if (page?.$('html').attr('lang') === locale.replace('_', '-')) return page.title;
  return text((await dlsiteProduct(request, ref, locale))?.work_name_masked);
}

async function steamTitle(request, ref, language) {
  const locale = { ja: 'japanese', 'zh-CN': 'schinese', 'zh-TW': 'tchinese', en: 'english' }[language];
  const params = new URLSearchParams({ appids: ref, l: locale, filters: 'basic', cc: 'US' });
  const answer = await request('https://store.steampowered.com/api/appdetails?' + params, { titleTimeout: 4500 });
  const game = (await answer.json())[ref]?.data;
  return String(game?.steam_appid || '') === ref ? text(game.name) : '';
}

async function storeTitles(keys, request, failed, known, dlsiteLinks) {
  const out = new Map();
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(keys.length, 5) }, async () => {
    while (cursor < keys.length) {
      const [source, ref] = keys[cursor++];
      const id = source + ':' + ref;
      const fetchTitle = source === 'DLsite' ? dlsiteTitle : steamTitle;
      const titles = {};
      for (const language of storeLanguages) {
        if (source === 'DLsite' && language === 'ja' && known.has(id)) {
          titles.ja = known.get(id);
          continue;
        }
        try {
          const title = await fetchTitle(request, ref, language, dlsiteLinks.get(ref));
          if (title) titles[language] = title;
          else failed.add(source);
        } catch { failed.add(source); }
      }
      if (source === 'DLsite') {
        if (titles.ja) {
          out.set(id, { original: titles.ja, ja: titles.ja,
            'zh-CN': marketName(titles['zh-CN'], 'zh-CN', titles.ja),
            'zh-TW': marketName(titles['zh-TW'], 'zh-TW', titles.ja),
            en: marketName(titles.en, 'en', titles.ja) });
        }
      } else if (Object.keys(titles).length) {
        const original = titles.en || titles.ja;
        out.set(id, { original, ja: titles.ja,
          'zh-CN': marketName(titles['zh-CN'], 'zh-CN', original),
          'zh-TW': marketName(titles['zh-TW'], 'zh-TW', original),
          en: marketName(titles.en, 'en', '') });
      }
    }
  }));
  return out;
}

async function collectLocalizedTitles(items, request) {
  const failed = new Set();
  const knownVndb = new Map();
  const knownStores = new Map();
  const vnIds = new Set();
  const editionIds = new Set();
  const products = new Map();
  const dlsiteLinks = new Map();
  for (const item of items) {
    const meta = item.metadata;
    if (meta?.source === 'VNDB') {
      const id = String(meta.ref || '').toLowerCase();
      if (/^v\d+$/.test(id)) {
        vnIds.add(id);
        if (meta.titleLanguages) knownVndb.set(id, meta.titleLanguages);
      } else if (/^r\d+$/.test(id)) editionIds.add(id);
    }
    for (const source of [meta, ...(item.catalog?.stores || [])]) {
      const product = storeRef(source);
      if (!product.length) continue;
      const key = product.join(':');
      products.set(key, product);
      if (source.source === 'DLsite') {
        const link = dlsiteWork(source.url);
        if (link?.ref === product[1] && link.url && !dlsiteLinks.has(link.ref)) dlsiteLinks.set(link.ref, link.url);
        if (source.titleLanguages?.ja) knownStores.set(key, source.titleLanguages.ja);
      }
    }
  }
  const [vndb, editions, stores] = await Promise.all([
    vndbTitles([...vnIds], knownVndb, request, failed),
    vndbEditionTitles([...editionIds], request, failed),
    storeTitles([...products.values()], request, failed, knownStores, dlsiteLinks)
  ]);
  const records = new Map();
  for (const item of items) {
    const meta = item.metadata;
    const primary = storeRef(meta).join(':');
    const names = { ...(meta?.localizedTitles || {}) };
    const ref = String(meta?.ref || '').toLowerCase();
    const current = meta?.source === 'VNDB' ? vndb.get(ref) || editions.get(ref) : stores.get(primary);
    for (const [language, title] of Object.entries(current || {})) if (title) names[language] = title;
    for (const store of item.catalog?.stores || []) {
      const key = storeRef(store).join(':');
      if (key === primary) continue;
      const found = stores.get(key);
      for (const language of storeLanguages) if (!names[language] && found?.[language]) names[language] = found[language];
    }
    if (names.original) records.set(item.id, names);
  }
  return { records, unavailable: [...failed].sort() };
}

module.exports = { vnTitleFields, collectLocalizedTitles };
