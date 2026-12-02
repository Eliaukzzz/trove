const { load } = require('cheerio');
const { setTimeout: delay } = require('node:timers/promises');
const { dlsiteWork, dlsitePage, dlsiteProduct, dlsiteProductUrl, dlsiteProductTags } = require('./dlsite.cjs');

const twoDFan = 'https://2dfan.com';
const ggbases = 'https://www.ggbases.com';
const api = 'https://api.vndb.org/kana';
const clocks = new Map();
const clean = name => String(name ?? '').replace(/\s+/g, ' ').trim();
const fold = name => clean(name).normalize('NFKC').toLowerCase();
const titleKey = name => fold(name).replace(/[^\p{L}\p{N}+]/gu, '');
const unique = names => [...new Map(names.map(clean).filter(Boolean).map(name => [fold(name), name])).values()];

async function request(url, options = {}) {
  const host = new URL(url).hostname;
  const now = Date.now();
  const when = Math.max(now, clocks.get(host) || 0);
  clocks.set(host, when + (host === '2dfan.com' || host === 'www.ggbases.com' ? 750 : 350));
  if (when > now) await delay(when - now);
  const response = await fetch(url, {
    ...options, signal: AbortSignal.timeout(host === 'www.ggbases.com' ? 25000 : 8500),
    headers: { 'User-Agent': 'TroveLibrary/1.1', ...options.headers }
  });
  if (response.status === 429) {
    const seconds = Number(response.headers.get('retry-after') || 15);
    clocks.set(host, Date.now() + Math.min(60, Math.max(5, Number.isFinite(seconds) ? seconds : 15)) * 1000);
  }
  if (!response.ok) throw new Error(`HTTP ${response.status} · ${host}`);
  return response;
}
const html = async url => load(await (await request(url)).text());
const kana = async (kind, body) => (await request(`${api}/${kind}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
})).json();

async function ggbPage(url) {
  try { return await html(url); }
  catch (error) {
    if (error.message.startsWith('HTTP')) throw error;
    await delay(800);
    return html(url);
  }
}

function idFilter(ids) {
  const filters = ids.map(id => ['id', '=', id]);
  return filters.length === 1 ? filters[0] : ['or', ...filters];
}

async function lookup(ids) {
  const entries = new Map();
  const links = new Map();
  for (let index = 0; index < ids.length; index += 10) {
    const bundle = ids.slice(index, index + 10);
    const filter = idFilter(bundle);
    const result = await kana('vn', {
      filters: filter, fields: 'id,title,aliases,titles.title,developers.name,developers.original,extlinks.url,tags.id,tags.name,tags.rating,tags.spoiler', results: 10
    }).catch(() => null);
    for (const vn of result?.results || []) entries.set(vn.id, vn);
    for (let page = 1; page <= 4; page++) {
      const data = await kana('release', {
        filters: ['and', ['vn', '=', filter], ['official', '=', 1]],
        fields: 'id,vns.id,vns.rtype,extlinks.url,producers.name,producers.original,producers.developer', results: 100, page
      }).catch(() => null);
      for (const release of data?.results || []) {
        for (const entry of release.vns.filter(vn => bundle.includes(vn.id) && vn.rtype === 'complete')) {
          links.set(entry.id, [...(links.get(entry.id) || []), ...release.extlinks.map(link => link.url)]);
        }
      }
      if (!data?.more) break;
    }
  }
  return { entries, links };
}

function officialStores(urls, existing) {
  const ranked = new Map();
  for (const raw of [existing, ...urls].filter(Boolean)) {
    let u;
    try { u = new URL(raw); } catch { continue; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') continue;
    const dlsite = dlsiteWork(raw);
    const steam = u.hostname === 'store.steampowered.com' && u.pathname.match(/^\/app\/(\d+)\b/)?.[1];
    if (dlsite?.url && !ranked.has('DLsite')) {
      ranked.set('DLsite', { source: 'DLsite', ...dlsite });
    }
    if (steam && !ranked.has('Steam')) {
      ranked.set('Steam', { source: 'Steam', ref: steam, url: `https://store.steampowered.com/app/${steam}/` });
    }
  }
  return [...ranked.values()];
}

function titleQuery(item, vn) {
  const metadata = item.metadata;
  const japanese = [metadata?.title, ...(metadata?.aliases || []), ...(vn?.titles || []).map(n => n.title), item.title]
    .filter(name => name && /[ぁ-ゖァ-ヿ]/u.test(name));
  return unique([...japanese, metadata?.title, item.title, ...(metadata?.aliases || []), ...(vn?.aliases || [])]);
}

async function storeData(store) {
  if (store.source === 'DLsite') {
    let page;
    try { page = await dlsitePage(request, store.ref, store.url, 'ja_JP'); }
    catch (error) { if (/HTTP 429/.test(error.message)) throw error; }
    if (!page || !page.$('dd a[href*="/genre/"][href*="work.genre"], #work_genre a').length) {
      const product = await dlsiteProduct(request, store.ref);
      if (product) return { ...store, ...dlsiteProductTags(product), url: dlsiteProductUrl(product, store.ref, store.url) };
      if (!page) throw new Error('DLsite 商品页不可用');
    }
    const { $ } = page;
    const genres = $('dd a[href*="/genre/"][href*="work.genre"], #work_genre a').toArray();
    const names = genres.map(a => clean($(a).text()));
    const tagIds = Object.fromEntries(genres.flatMap((a, i) => {
      const id = $(a).attr('href')?.match(/\/genre\/(\d+)(?:\/|$)/u)?.[1];
      return id && names[i] ? [[names[i], id]] : [];
    }));
    const formats = $('dt').filter((_, tag) => /^(作品形式|作品タイプ)$/.test(clean($(tag).text())))
      .next('dd').find('a').map((_, a) => $(a).text()).get();
    const maker = ($('meta[property="og:title"]').attr('content') || '').match(/\[([^\]]+)\]\s*\|\s*DLsite/i)?.[1] || '';
    return { ...store, url: page.url, tags: unique([...formats, ...names]), tagIds, maker: clean(maker) };
  }
  const pages = [
    html(store.url + '?l=schinese'),
    request('https://store.steampowered.com/api/appdetails?' + new URLSearchParams({ appids: store.ref, l: 'schinese' }))
      .then(response => response.json()).then(data => data[store.ref]?.data)
  ];
  const [page, details] = await Promise.allSettled(pages);
  const $ = page.value;
  const tags = $ ? $('.popular_tags .app_tag, .glance_tags a.app_tag').map((_, a) => $(a).text()).get() : [];
  const data = details.value;
  if (!tags.length && !data && !$?.('.apphub_AppName').length) throw new Error('Steam 商店标签暂不可用');
  return { ...store, tags: unique([...tags, ...(data?.genres || []).map(g => g.description)]), maker: (data?.developers || []).join(' / ') };
}

function candidateScore(title, names) {
  const key = titleKey(title);
  if (key.length < 3) return 0;
  let best = 0;
  for (const name of names) {
    const n = titleKey(name);
    if (n === key) return 10;
    const nums = s => (s.match(/\d+/g) || []).join(',');
    if (n.length >= 8 && key.length >= 8 && nums(n) === nums(key) &&
      (n.startsWith(key) || key.startsWith(n)) && Math.min(n.length, key.length) / Math.max(n.length, key.length) >= .8) best = 8;
  }
  return best;
}

async function fanDetail(id) {
  const url = `${twoDFan}/subjects/${id}`;
  const $ = await html(url);
  const title = clean($('.subject-title').first().text());
  if (!title) throw new Error('2DFan 作品页不可用');
  const makers = $('.subject-info dt').filter((_, dt) => /^(品牌|制作方|制作社团|开发商)$/.test(clean($(dt).text())))
    .next('dd').find('a').map((_, a) => $(a).text()).get();
  return {
    source: '2DFan', ref: String(id), url, title,
    aliases: $('.subject-aka').first().text().split(/\s+\/\s+/).map(clean).filter(Boolean),
    tags: unique($('.subject-tags-inline a[href^="/tags/"]').map((_, a) => $(a).text()).get()),
    makers: unique(makers)
  };
}

async function findFan(item, names) {
  if (!item.metadata || item.metadata.source === '本地文件') return null;
  const keywords = unique(names).filter(name => titleKey(name).length >= 3).slice(0, 3);
  for (const query of keywords) {
    const response = await request(`${twoDFan}/search?` + new URLSearchParams({ keyword: query }));
    if (new URL(response.url).pathname === '/login') {
      const error = new Error('2DFan 当前要求登录');
      error.code = 'LOGIN';
      throw error;
    }
    const $ = load(await response.text());
    const ranked = $('.subject-card-title a[href^="/subjects/"]').map((_, card) => ({
      id: $(card).attr('href')?.match(/^\/subjects\/(\d+)$/)?.[1], score: candidateScore($(card).text(), names)
    })).get().filter(row => row.id && row.score >= 8).sort((a, b) => b.score - a.score);
    for (const selected of ranked.slice(0, 3)) {
      const detail = await fanDetail(selected.id);
      const verified = Math.max(...[detail.title, ...detail.aliases].map(name => candidateScore(name, names)));
      const key = titleKey(detail.title);
      const localKey = titleKey(item.metadata.title || item.title);
      const bundle = /(?:completeedition|合集|限定版|総集編|外伝|fd|完全版|append)/i;
      if (verified >= 8 && (verified === 10 || !bundle.test(key) || bundle.test(localKey)) &&
        (ranked[1]?.score !== ranked[0]?.score || verified === 10 && ranked.filter(row => row.score === 10).length === 1)) return detail;
    }
  }
  return null;
}

function ggbTitle(value) {
  return clean(value).replace(/^❀[^❀]+❀\s*/, '').replace(/^(?:\[[^\]]+\]\s*)+/, '')
    .replace(/\s*\((?:Win(?:dows)?(?:\/Mac)?|Mac|Steam|English|Chinese|Japanese)\)\s*$/i, '')
    .replace(/(?:\s*\[[^\]]+\])+\s*$/, '')
    .replace(/(?:[\s_(]+)v(?:er(?:sion)?\.?)?[\s._-]*\d+(?:[._]\d+)*\)?(?:\.(?:zip|rar|7z))?\s*$/i, '')
    .replace(/\.(?:zip|rar|7z)\s*$/i, '').trim();
}

function ggbRef(value) {
  try {
    const u = new URL(value, ggbases);
    const id = u.searchParams.get('id');
    if (['www.ggbases.com', 'ggbases.com'].includes(u.hostname) && u.pathname === '/view.so' && /^\d+$/.test(id || '')) return id;
  } catch {}
  return '';
}

async function ggbDetail(id) {
  const url = ggbases + '/view.so?id=' + id;
  const $ = await ggbPage(url);
  if (!$('#extagstable').length) throw Error('GGBases 条目页暂不可用');
  const scripts = $('script:not([src])').map((_, script) => $(script).text()).get().join('\n');
  const raw = scripts.match(/\b(?:var|const|let)\s+extags\s*=\s*("(?:[^"\\]|\\.)*")\s*;/)?.[1];
  let extended = [];
  if (raw) {
    try { extended = JSON.parse(raw).split(';'); } catch {}
  }
  const chips = $('a[href*="search.so?"][href*="qq=t"]').map((_, a) => $(a).text()).get();
  const tags = unique([...chips, ...extended]).filter(tag => tag.length <= 100);
  return { source: 'GGBases', ref: id, url, tags, title: clean($('title').text().replace(/\s+BT\/Magnet-GGBases.*$/i, '')) };
}

async function findGgb(row, names, stores) {
  if (!row.metadata || row.metadata.source === '本地文件') return null;
  const original = ggbRef(row.coverAsset?.url || '');
  if (original) {
    const detail = await ggbDetail(original);
    if (detail.tags.length) return detail;
  }
  const product = stores.find(store => store.source === 'DLsite')?.ref;
  const keywords = unique([product, ...names, row.metadata.title, row.title]).filter(name => titleKey(name).length >= 3).slice(0, 3);
  const tried = new Set();
  let failure;
  for (const query of keywords) {
    let $;
    try {
      $ = await ggbPage(ggbases + '/search.so?title=' + encodeURIComponent(query));
      if (!$('title').text().includes('GGBases')) throw Error('GGBases 搜索结果暂不可用');
    } catch (error) { failure = error; continue; }
    const matches = $('td.t-l a[href*="/view.so?"]').map((_, el) => {
      const caption = clean($(el).text());
      const ids = caption.match(/\b(?:RJ|VJ)\d+\b/ig) || [];
      const byID = product && ids.some(id => id.toUpperCase() === product);
      const title = ggbTitle(caption);
      const score = byID ? 12 : product && ids.length ? 0 : candidateScore(title, names) === 10 ? 10 : 0;
      return { id: ggbRef($(el).attr('href')), score };
    }).get().filter(candidate => candidate.id && candidate.score && !tried.has(candidate.id)).sort((a, b) => b.score - a.score);
    for (const match of matches.slice(0, 3)) {
      tried.add(match.id);
      try {
        const detail = await ggbDetail(match.id);
        if (detail.tags.length) return detail;
      } catch (error) { failure = error; }
    }
  }
  if (failure) throw failure;
  return null;
}

function makerNames(item, vn, stores, fan) {
  const safeMaker = names => names.map(clean).filter(value => value && !/^(?:未知|不明|N\/A)$/i.test(value));
  const chosen = item.overrides?.includes('developer') ? item.developer : item.developer || item.metadata?.developer;
  const primary = safeMaker((chosen || vn?.developers?.map(x => x.name).join(' / ') || stores.find(s => s.maker)?.maker ||
    fan?.makers?.join(' / ') || item.catalog?.makers?.join(' / ') || '').split(/\s+\/\s+/));
  return { makers: unique(primary), aliases: unique(safeMaker([
    ...(vn?.developers || []).flatMap(v => [v.name, v.original]), ...(fan?.makers || []), ...stores.flatMap(s => s.maker.split(/\s+\/\s+/))
  ])) };
}

// A normalized ID stays the display authority even when a secondary site is unavailable.
async function enrich(library, { force = false, notify, only = [], ggOnly = false } = {}) {
  const entries = library.list().filter(row => row.kind === 'game' && (!only.length || only.includes(row.id)));
  const summary = { total: entries.length, done: 0, makers: 0, store: 0, twoDFan: 0, ggbases: 0, failed: 0 };
  const vndbIds = unique(entries.map(row => row.metadata?.ref).filter(ref => /^v\d+$/.test(ref || '')));
  const { entries: vns, links } = ggOnly ? { entries: new Map(), links: new Map() } : await lookup(vndbIds);
  let fanLoginAt = 0;
  let next = 0;
  async function worker() {
    while (next < entries.length) {
      const row = entries[next++];
      const prior = row.catalog || {};
      const vn = vns.get(row.metadata?.ref);
      const stores = new Map((prior.stores || []).map(source => [source.source, source]));
      let fan = prior.twoDFan || null, status = prior.twoDFanStatus || '', gg = prior.ggbases || null;
      let ggStatus = prior.ggbasesStatus || '', failed = false;
      const names = titleQuery(row, vn);
      const recognizedStores = officialStores([...(vn?.extlinks || []).map(link => link.url), ...(links.get(row.metadata?.ref) || [])], row.metadata?.url);
      if (!ggOnly) await Promise.all([
        (async () => {
          for (const source of recognizedStores) {
            if (!force && stores.get(source.source)?.tags.length) continue;
            try {
              const details = await storeData(source);
              const previous = stores.get(source.source);
              if (!previous?.tags.length || details.tags.length) stores.set(source.source, details);
            }
            catch { failed = true; }
          }
        })(),
        (async () => {
          if (fan && !force) return;
          if (Date.now() - fanLoginAt < 60000 && row.metadata && row.metadata.source !== '本地文件') {
            status = 'login-required';
            return;
          }
          try {
            const found = await findFan(row, names);
            if (found) fan = found;
            status = fan ? 'verified' : row.metadata?.source === '本地文件' || !row.metadata ? 'local-or-uncertain' : 'no-match';
          } catch (error) {
            failed = true;
            if (error.code === 'LOGIN') fanLoginAt = Date.now();
            if (!fan) status = error.code === 'LOGIN' ? 'login-required' : 'source-unavailable';
          }
        })()
      ]);
      const storeList = [...stores.values()];
      if (!gg?.tags.length || force) {
        try {
          const found = await findGgb(row, unique([...names, ...(fan?.aliases || []), fan?.title]), [...storeList, ...recognizedStores]);
          if (found) gg = found;
          ggStatus = gg ? 'verified' : row.metadata?.source === '本地文件' || !row.metadata ? 'local-or-uncertain' : 'no-verified-tags';
        } catch { failed = true; if (!gg) ggStatus = 'source-unavailable'; }
      }
      const makers = ggOnly ? { makers: prior.makers || [], aliases: prior.aliases || [] } : makerNames(row, vn, storeList, fan);
      const vndbTags = vn?.tags.filter(tag => tag.rating >= 1.5 && !tag.spoiler).sort((a, b) => b.rating - a.rating).slice(0, 20);
      const vndb = vndbTags ? unique(vndbTags.map(tag => tag.name)) : prior.vndb || [];
      const vndbTagIds = vndbTags
        ? Object.fromEntries(vndbTags.filter(tag => /^g\d+$/u.test(tag.id) && tag.name).map(tag => [clean(tag.name), tag.id]))
        : prior.vndbTagIds;
      try {
        const current = library.get(row.id);
        if (current.metadata?.ref === row.metadata?.ref) {
          library.write({ ...current, catalog: { ...makers, stores: storeList, twoDFan: fan, twoDFanStatus: status, ggbases: gg, ggbasesStatus: ggStatus, vndb, vndbTagIds, checkedAt: new Date().toISOString() } });
        }
      } catch { failed = true; }
      summary.done++;
      summary.makers += Number(Boolean(makers.makers.length));
      summary.store += Number(storeList.some(source => source.tags.length));
      summary.twoDFan += Number(Boolean(fan?.tags.length));
      summary.ggbases += Number(Boolean(gg?.tags.length));
      summary.failed += Number(failed);
      notify?.({ ...summary, title: row.title, status: ggOnly ? ggStatus : status });
    }
  }
  await Promise.all(Array.from({ length: ggOnly ? 6 : 3 }, worker));
  return summary;
}

module.exports = { enrich, fanDetail, storeData };
