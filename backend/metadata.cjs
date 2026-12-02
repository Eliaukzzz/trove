const path = require('node:path');
const fs = require('node:fs/promises');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { load } = require('cheerio');
const { vndbNames } = require('./title-names.cjs');
const { vnTitleFields, collectLocalizedTitles } = require('./title-sources.cjs');
const { dlsiteWork, dlsitePage, dlsiteProduct, dlsiteProductUrl, dlsiteProductTags, dlsiteImage } = require('./dlsite.cjs');

const headers = { 'User-Agent': 'TroveLibrary/1.0 (personal desktop game catalog)' };
const vnFields = vnTitleFields + ',aliases,released,description,image.thumbnail,image.url,image.sexual,image.violence,developers.name,rating,languages';
const pending = new Map();
const sources = ['VNDB', 'DLsite', 'Steam'];
const { metadataAliases: localAliases } = require('./library.cjs');

function plain(html = '') {
  return load(String(html).replace(/<br\b[^>]*>/gi, '\n'), {}, false).text()
    .replace(/\[(?:\/?(?:url|b|i|spoiler|quote|code|raw|u))(?:=[^\]]*)?\]/gi, '')
    .replace(/\r/g, '').replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 16000);
}

function normalize(s) {
  return String(s || '').normalize('NFKC').toLowerCase()
    .replaceAll(/\b(?:part\s+)?([ivx]{1,4})\b/g, (m, roman) => ({ i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' })[roman] || m)
    .replaceAll('+', 'plus').replace(/[^\p{L}\p{N}]/gu, '');
}

function queryNames(item) {
  const title = item.title;
  const guesses = [localAliases[title] || localAliases[item.original], title];
  const compact = title.replace(/(?:\s+International|[. _-]*(?:v(?:er)?\.?\s*)?\d+\.\d+(?:\.\d+)*|\s+AnimationDL)\s*$/i, '').trim();
  const prefix = title.split(/[～〜]/)[0].trim();
  if (compact !== title && compact.length > 3) guesses.push(compact);
  if (prefix !== title && normalize(prefix).length > 5) guesses.push(prefix);
  return [...new Set(guesses.filter(Boolean))].slice(0, 3);
}

function confidence(query, aliases) {
  const q = normalize(query);
  if (!q) return 0;
  for (const title of aliases) if (normalize(title) === q) return 100;
  const numbers = value => [...new Set(value.match(/\d+/g) || [])].join(',');
  const terms = numbers(q);
  let best = 0;
  for (const title of aliases) {
    const n = normalize(title);
    if (q.length >= 7 && title.split(/\s*[–—｜|]\s*|\s+-\s+|\s+/).some(word => normalize(word) === q)) best = Math.max(best, 91);
    if (!n || terms !== numbers(n)) continue;
    if (q.length >= 7 && (n.startsWith(q) || n.endsWith(q)) && n.length <= q.length * 2.45) best = Math.max(best, 90);
    else if (n.length >= 7 && q.startsWith(n) && q.length <= n.length * 2.45) best = Math.max(best, 80);
  }
  return best;
}

async function request(url, { titleTimeout = 10000, ...options } = {}) {
  const response = await fetch(url, {
    ...options, signal: AbortSignal.timeout(titleTimeout),
    headers: { ...headers, ...options.headers }
  });
  if (!response.ok) throw Error(`HTTP ${response.status} · ${new URL(url).hostname}`);
  return response;
}

async function vndb(query) {
  const id = query.match(/^(?:https?:\/\/vndb\.org\/)?(v\d+)\/?$/i)?.[1]?.toLowerCase();
  const response = await request('https://api.vndb.org/kana/vn', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filters: id ? ['id', '=', id] : ['search', '=', query], fields: vnFields,
      sort: id ? 'id' : 'searchrank', results: id ? 1 : 10
    })
  });
  const payload = await response.json();
  return payload.results.map(row => {
    const aliases = [...new Set([row.title, row.alttitle, ...row.aliases, ...row.titles.flatMap(title => [title.title, title.latin])].filter(Boolean))];
    return {
      source: 'VNDB', ref: row.id, url: `https://vndb.org/${row.id}`, title: row.title,
      titleLanguages: vndbNames(row),
      aliases, developer: row.developers.map(dev => dev.name).join(' / '), release: row.released || '',
      description: plain(row.description ?? ''), rating: row.rating, languages: row.languages,
      artUrl: row.image?.url || row.image?.thumbnail || '',
      artSafe: row.image?.sexual === 0 && row.image?.violence < 1,
      score: id ? 100 : confidence(query, aliases)
    };
  });
}

async function dlsite(query, store = 'maniax') {
  const work = dlsiteWork(query);
  if (work) return [await dlsiteDetails({ source: 'DLsite', ...work, score: 100 })];
  const response = await request(`https://www.dlsite.com/${store}/fsr?` + new URLSearchParams({ keyword: query }));
  const $ = load(await response.text());
  const found = new Map();
  $('a[href*="/work/=/product_id/"]').each((_, el) => {
    const title = $(el).text().trim();
    const link = dlsiteWork($(el).attr('href'));
    if (link && title && !found.has(link.ref)) {
      found.set(link.ref, { source: 'DLsite', ...link, title, aliases: [title], score: confidence(query, [title]) });
    }
  });
  return [...found.values()].slice(0, 18);
}

async function dlsiteDetails(result) {
  let product;
  try { product = await dlsiteProduct(request, result.ref); }
  catch (error) { if (/HTTP 429/.test(error.message)) throw error; }
  const productTitle = typeof product?.work_name_masked === 'string' ? product.work_name_masked.trim() : '';
  if (productTitle) {
    const url = dlsiteProductUrl(product, result.ref, result.url);
    const store = dlsiteProductTags(product);
    return {
      ...result, url, title: productTitle, aliases: [productTitle], developer: store.maker,
      release: Number(product.is_ana) === 1 ? '' : String(product.regist_date || '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] || '',
      description: plain(product.intro_s_masked || ''), titleLanguages: { ja: productTitle },
      artUrl: dlsiteImage(product), artSafe: product.age_category_string === 'general',
      store: { source: 'DLsite', ref: result.ref, url, ...store }
    };
  }
  const page = await dlsitePage(request, result.ref, result.url, 'ja_JP');
  if (!page) throw Error('DLsite 未返回可核对的公开作品资料。');
  const { $, title, url } = page;
  const field = label => {
    const tr = $('#work_outline tr').filter((_, row) => $(row).find('th').text().trim() === label).first().find('td').text().trim();
    if (tr) return tr;
    const term = $('dt').filter((_, node) => $(node).text().trim() === label).first();
    return term.next('dd').text().trim();
  };
  const ogTitle = $('meta[property="og:title"]').attr('content') || '';
  const developer = field('サークル名') || field('ブランド名') || ogTitle.match(/\[([^\]]+)\]\s*\|\s*DLsite/i)?.[1] || '';
  const date = (field('販売日') || field('発売日')).match(/(\d{4})[年/-]\s*(\d{1,2})[月/-]\s*(\d{1,2})/);
  const release = date ? `${date[1]}-${date[2].padStart(2, '0')}-${date[3].padStart(2, '0')}` : '';
  const desc = $('meta[property="og:description"]').attr('content')?.split(/\s*「DLsite/)[0] || '';
  return {
    ...result, url, title, aliases: [title], developer, release, description: plain(desc),
    titleLanguages: $('html').attr('lang') === 'ja-JP' ? { ja: title } : undefined,
    artUrl: $('meta[property="og:image"]').attr('content') || '', artSafe: field('年齢指定').includes('全年齢')
  };
}

async function steam(query) {
  const id = query.match(/^(?:https?:\/\/store\.steampowered\.com\/app\/)?(\d+)(?:\/.*)?$/)?.[1];
  if (id) return [await steamDetails({ source: 'Steam', ref: id, url: `https://store.steampowered.com/app/${id}/`, score: 100 })];
  const response = await steamRequest('https://store.steampowered.com/api/storesearch/?' + new URLSearchParams({ term: query, l: 'schinese', cc: 'US' }));
  const payload = await response.json();
  return (payload.items || []).map(row => ({
    source: 'Steam', ref: String(row.id), title: row.name, aliases: [row.name],
    url: `https://store.steampowered.com/app/${row.id}/`, score: confidence(query, [row.name])
  }));
}

async function steamRequest(url) {
  try { return await request(url); }
  catch (error) {
    if (!(error instanceof TypeError) && error.name !== 'TimeoutError') throw error;
    return request(url);
  }
}

async function steamDetails(result) {
  const endpoint = 'https://store.steampowered.com/api/appdetails?';
  const response = await steamRequest(endpoint + new URLSearchParams({ appids: result.ref, l: 'schinese', cc: 'US' }));
  const row = (await response.json())[result.ref]?.data;
  if (!row) throw Error('Steam 未返回有效的商店信息。');
  const displayDate = row.release_date?.date || '';
  const date = displayDate.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  const release = date ? `${date[1]}-${date[2].padStart(2, '0')}-${date[3].padStart(2, '0')}` : displayDate;
  return {
    ...result, url: `https://store.steampowered.com/app/${result.ref}/`, title: row.name, aliases: [row.name], developer: row.developers?.join(' / ') || '',
    release: row.release_date?.coming_soon ? '' : release,
    description: plain(row.short_description), artUrl: row.header_image || '',
    artSafe: Number(row.required_age || 0) < 18 && !(row.content_descriptors?.ids || []).length
  };
}

function provider(source, query) {
  switch (source) {
    case 'VNDB': return vndb(query);
    case 'DLsite': return dlsite(query);
    case 'Steam': return steam(query);
    default: throw Error('未知的资料来源。');
  }
}

async function search(query, source) {
  query = String(query || '').trim().slice(0, 180);
  if (!query) throw Error('请输入作品名或作品链接。');
  if (dlsiteWork(query)) source = 'DLsite';
  if (!sources.includes(source)) throw Error('请选择资料来源。');
  const k = source + ':' + query;
  if (pending.has(k)) return pending.get(k);
  const p = source === 'DLsite' ? dlsite(query).then(rows => rows.length ? rows : dlsite(query, 'pro')) : provider(source, query);
  pending.set(k, p);
  try { return await p; }
  finally { pending.delete(k); }
}

function exact(rows, query = '') {
  const minimum = /^[\u0000-\u007f]+$/.test(query) && rows[0]?.source === 'VNDB' ? 100 : 90;
  const sorted = rows.filter(row => row.score >= minimum).sort((a, b) => b.score - a.score);
  if (!sorted.length || (sorted[1]?.score === sorted[0].score)) return null;
  if (sorted[0].score < 100 && rows.filter(row => row.score >= 80).length > 1) return null;
  // Short titles are ambiguous without a verified alias.
  if (query && normalize(query).length < 5) return null;
  return sorted[0];
}

async function match(item) {
  const query = queryNames(item);
  if (item.title.includes('Viewer')) return { result: null, status: 'unmatched' };
  const automaticSources = /RPG|独立/i.test(item.category) ? ['DLsite', 'VNDB'] : ['VNDB', 'DLsite'];
  let candidates = false, successful = 0, failures = 0;
  for (const source of automaticSources) {
    for (const name of query) {
      try {
        const rows = await search(name, source);
        successful++;
        candidates ||= rows.length > 0;
        const studio = item.overrides?.includes('developer') && item.developer;
        const scoped = studio ? rows.filter(row => !row.developer || normalize(row.developer).includes(normalize(studio))) : rows;
        const result = exact(scoped, name);
        if (result) return { result, status: 'matched' };
      } catch (error) {
        failures++;
        if (/HTTP 429/.test(error.message)) return { result: null, status: 'error', rateLimited: true };
        break;
      }
    }
  }
  return { result: null, status: candidates ? 'review' : successful && !failures ? 'unmatched' : 'error' };
}

async function artwork(directory, meta) {
  const url = meta.artUrl;
  if (!url) return '';
  let host;
  try { host = new URL(url); } catch { return ''; }
  if (host.protocol !== 'https:' || !/^(?:[st]\.vndb\.org|t?cvndb\.org|img\.dlsite\.jp|[\w.-]+\.steamstatic\.com)$/.test(host.hostname)) return '';
  const folder = path.join(directory, 'covers');
  const disk = createHash('sha256').update(url).digest('hex').slice(0, 32);
  const response = await request(url, { redirect: 'error' });
  const type = response.headers.get('content-type')?.split(';')[0];
  const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' }[type];
  if (!extension || Number(response.headers.get('content-length') || 0) > 8_000_000) return '';
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > 8_000_000) return '';
  const file = disk + '.' + extension;
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, file), buffer);
  return file;
}

async function apply(library, id, result) {
  const source = result.source;
  if (!sources.includes(source) || !new RegExp(source === 'VNDB' ? '^v\\d+$' : source === 'DLsite' ? '^(?:RJ|VJ)\\d+$' : '^\\d+$').test(result.ref)) {
    throw Error('资料来源或作品编号无效。');
  }
  let meta;
  if (source === 'VNDB') meta = result.description === undefined ? (await vndb(result.ref))[0] : result;
  if (source === 'DLsite') meta = await dlsiteDetails(result);
  if (source === 'Steam') meta = await steamDetails(result);
  if (!meta) throw Error('找不到来源条目。');
  const previous = library.get(id);
  const matchesPrevious = previous.metadata?.source === meta.source && previous.metadata?.ref === meta.ref;
  const [cover, locales] = await Promise.all([
    artwork(library.directory, meta).catch(() => ''),
    collectLocalizedTitles([{ id, metadata: { ...meta, localizedTitles: matchesPrevious ? previous.metadata.localizedTitles : undefined },
      catalog: matchesPrevious ? previous.catalog : undefined }], request).catch(() => null)
  ]);
  const current = library.get(id);
  const { score, titleLanguages, store, ...details } = meta;
  const sameWork = current.metadata?.source === details.source && current.metadata?.ref === details.ref;
  const localizedTitles = locales?.records.get(id) || (sameWork && current.metadata.localizedTitles) || titleLanguages;
  let catalog = sameWork ? current.catalog : null;
  if (store?.tags.length) {
    catalog = { ...catalog, stores: [...(catalog?.stores || []).filter(entry => entry.source !== store.source), store] };
  }
  return library.write({ ...current, catalog,
    metadata: { ...details, ...(localizedTitles ? { localizedTitles } : {}), cover: cover || (sameWork && current.metadata.cover) || '', scrapedAt: new Date().toISOString() }, scrape: 'matched' });
}

async function refreshTitleNames(library) {
  const items = library.list().filter(row => row.kind === 'game' && sources.includes(row.metadata?.source));
  const { records, unavailable } = await collectLocalizedTitles(items, request);
  let updated = 0;
  library.transaction(() => {
    const current = new Map(library.list().map(item => [item.id, item]));
    for (const previous of items) {
      const localizedTitles = records.get(previous.id);
      const item = current.get(previous.id);
      if (!localizedTitles || item?.metadata?.source !== previous.metadata.source || item.metadata.ref !== previous.metadata.ref) continue;
      if (JSON.stringify(localizedTitles) === JSON.stringify(item.metadata.localizedTitles)) continue;
      library.write({ ...item, metadata: { ...item.metadata, localizedTitles } });
      updated++;
    }
  });
  return { total: items.length, verified: records.size, updated, unavailable };
}

async function batch(library, onProgress) {
  const targets = library.list().filter(item => item.kind === 'game' && !item.metadata);
  const summary = { total: targets.length, done: 0, matched: 0, review: 0, unmatched: 0, error: 0 };
  const used = new Set(library.list().filter(item => item.metadata).map(item => `${item.metadata.source}:${item.metadata.ref}`));
  for (const item of targets) {
    let state, errorDetail;
    try {
      const { result, status, rateLimited } = await match(item);
      if (rateLimited) return { ...summary, rateLimited: true };
      state = status;
      if (result) {
        const key = `${result.source}:${result.ref}`;
        if (used.has(key)) state = 'review';
        else { await apply(library, item.id, result); used.add(key); }
      }
    } catch (error) { state = 'error'; errorDetail = error.message; }
    let current;
    try { current = library.get(item.id); } catch { /* It may be removed while working. */ }
    if (current && !current.metadata) library.write({ ...current, scrape: state });
    summary[state]++;
    summary.done++;
    onProgress?.({ ...summary, title: item.title, status: state, errorDetail });
    await delay(220);
  }
  return summary;
}

async function backfillCovers(library, onProgress) {
  const hasCachedCover = async row => {
    const name = row.coverAsset?.cover || row.metadata?.cover;
    if (!name) return false;
    try { return (await fs.stat(path.join(library.directory, 'covers', name))).isFile(); }
    catch { return false; }
  };
  for (const item of library.list().filter(row => !row.coverAsset && sources.includes(row.metadata?.source))) {
    if (await hasCachedCover(item)) continue;
    try {
      let details = item.metadata;
      let cover = await artwork(library.directory, details).catch(() => '');
      if (!cover && !(details.source === 'VNDB' && details.ref.startsWith('r'))) {
        const [found] = await search(details.url && details.source === 'DLsite' ? details.url : details.ref, details.source);
        if (found?.artUrl && found.artUrl !== details.artUrl) {
          details = found;
          cover = await artwork(library.directory, details);
        }
      }
      const current = library.get(item.id);
      if (cover && current.metadata?.ref === item.metadata.ref && !current.coverAsset && !await hasCachedCover(current)) {
        const { artUrl, artSafe } = details;
        library.write({ ...current, metadata: { ...current.metadata, artUrl, artSafe, cover } });
      }
      onProgress?.(item.title, cover ? 'cached' : 'unavailable');
    } catch (error) { onProgress?.(item.title, error.message); }
    await delay(220);
  }
}

module.exports = { search, apply, batch, backfillCovers, refreshTitleNames };
