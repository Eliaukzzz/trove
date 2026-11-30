const { load } = require('cheerio');

const urls = {
  ehtags: 'https://raw.githubusercontent.com/scooderic/exhentai-tags-chinese-translation/HEAD/dist/ehtags-cn.json',
  vndbEnglish: 'https://raw.githubusercontent.com/mokurin000/vndb_chinese_translation/HEAD/tags/new.md',
  vndbChinese: 'https://raw.githubusercontent.com/mokurin000/vndb_chinese_translation/HEAD/tags/readme.md',
  vndbProfile: 'https://raw.githubusercontent.com/JodieRuth/VNDB-Profile-Search/HEAD/public/data/vndb-meta-translations.json',
  greasyFork: 'https://update.greasyfork.org/scripts/445990/VNDBTranslatorLib_.js',
  dlsite: 'https://www.dlsite.com/',
  steam: 'https://store.steampowered.com/tagdata/populartags/'
};

// These IDs were present on official product pages but omitted from the genre lists.
const dlsiteSupplement = [
  ['115', '逆レ', 'Reverse R', '反向奸'],
  ['120', '近親もの', 'Relative Matter', '骨科'],
  ['139', '秘密さわさわ', 'Secret Fondling', '偷偷摸摸'],
  ['151', '閉じ込め', 'Captured', '限制自由'],
  ['154', '超ひどい', 'Very Mean', '造孽'],
  ['163', '畜えち', 'Beast Buddies', '兽X'],
  ['201', '責め苦', 'Agony', '拷打'],
  ['207', 'つるぺた', 'Petite', '萝'],
  ['296', 'シリーズもの', 'Serial Product', '系列作品'],
  ['495', 'すやすやえっち', 'Sleep Sex', '睡奸/迷奸'],
  ['536', '女性優位', 'Femdom', '女性主导'],
  ['541', '獣人', 'Beastkin', '兽人'],
  ['643', '人格排泄', 'Personality Excretion', '人格排泄'],
  ['648', '淫紋', 'Womb Tattoo / Lust Crest', '淫纹'],
  ['661', '常識改変', 'Altered Sense of Normal', '常识改变']
];

const clean = name => typeof name === 'string' ? name.replace(/\s+/gu, ' ').trim() : '';
const fold = name => clean(name).normalize('NFKC').replace(/[’‘]/gu, "'").toLowerCase();
const chinese = text => /\p{Script=Han}/u.test(text) && !/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text);
const decode = (text, encoded) => typeof text !== 'string' ? '' : clean(encoded ? Buffer.from(text, 'base64').toString('utf8') : text);

async function read(url) {
  const request = () => fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: { 'User-Agent': 'TroveLibrary/1.1' }
  });
  let response = await request().catch(() => null);
  if (!response || [502, 503, 504].includes(response.status)) response = await request();
  if (!response.ok) throw Error('HTTP ' + response.status + ' from ' + new URL(url).host);
  return response.text();
}

async function ehtags() {
  return JSON.parse(await read(urls.ehtags)).filter(row => typeof row?.k === 'string' && typeof row?.v === 'string');
}

async function vndbCommunity() {
  const [enText, zhText] = await Promise.all([read(urls.vndbEnglish), read(urls.vndbChinese)]);
  const english = new Map();
  for (const line of enText.split(/\r?\n/u)) {
    const match = line.match(/^\s*\|?\s*(.*?)\s*\|\s*\[(g\d+)\]\(https?:\/\/vndb\.org\/\2\)/iu);
    if (match) english.set(match[2], clean(match[1]));
  }
  const rows = new Map();
  for (const line of zhText.split(/\r?\n/u)) {
    const match = line.match(/^\s*\|?\s*\[([^\]]+)\]\(https?:\/\/vndb\.org\/(g\d+)\)\s*\|/iu);
    if (match && chinese(match[1]) && english.get(match[2])) {
      rows.set(match[2], { id: match[2], en: english.get(match[2]), zh: clean(match[1]) });
    }
  }
  return [...rows.values()];
}

async function vndbProfile() {
  const data = JSON.parse(await read(urls.vndbProfile));
  const rows = Object.values(data.tags || {}).flatMap(row => {
    const en = decode(row?.en, row?.enEncoded);
    const zh = decode(row?.zh, row?.zhEncoded);
    return en && /^g\d+$/u.test(row?.vndbId) ? [{ id: row.vndbId, en, zh: chinese(zh) ? zh : '' }] : [];
  });
  if (rows.filter(row => row.zh).length < 1000) throw Error('VNDB Profile Search translations missing');
  return rows;
}

async function vndbSupplement() {
  // Read string literals from the published tag/trait map without executing the script.
  const lines = (await read(urls.greasyFork)).split(/\r?\n/u);
  const start = lines.findIndex(line => line.includes('(标签与特征)'));
  const end = lines.findIndex((line, index) => index > start && line.includes('(通用项)'));
  if (start < 0 || end < 0) throw Error('VNDB supplemental tag map missing');
  const matches = new Map();
  for (const line of lines.slice(start, end)) {
    const pair = line.match(/^\s*("(?:[^"\\]|\\.)*")\s*:\s*("(?:[^"\\]|\\.)*")\s*[,}]/u);
    if (!pair) continue;
    try {
      const en = clean(JSON.parse(pair[1])), zh = clean(JSON.parse(pair[2]));
      if (!en || !chinese(zh) || /[°'’]$/u.test(zh)) continue;
      const key = fold(en);
      matches.set(key, matches.has(key) && matches.get(key)?.zh !== zh ? null : { en, zh });
    } catch {
      // This entry is not a JSON string pair.
    }
  }
  return [...matches.values()].filter(Boolean);
}

function joinLocales(pages) {
  const rows = new Map();
  for (const [locale, names] of pages) {
    for (const [id, name] of names) {
      if (!rows.has(id)) rows.set(id, { id });
      rows.get(id)[locale] = name;
    }
  }
  return [...rows.values()];
}

function addDLsiteSupplement(rows) {
  const entries = new Map(dlsiteSupplement.map(([id, ja, en, zh]) => [id, { id, ja, en, zh }]));
  for (const row of rows) {
    const previous = entries.get(row.id);
    entries.set(row.id, previous ? {
      ...previous, ...row,
      en: row.en && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(row.en) ? row.en : previous.en,
      aliases: [...new Set([...(row.aliases || []), previous.ja, previous.en, previous.zh, row.en].filter(Boolean))]
    } : row);
  }
  return [...entries.values()];
}

function dlsiteGenres(text, lang) {
  const $ = load(text);
  if ($('html').attr('lang') !== lang) throw Error('Unexpected DLsite page language');
  const names = new Map();
  for (const link of $('.versatility_linklist_item a[href]').toArray()) {
    const id = $(link).attr('href')?.match(/\/genre\/(\d+)(?:\/|$)/u)?.[1];
    const name = clean($(link).text()).replace(/\s*\([\d.,]+\)\s*$/u, '').trim();
    if (id && name) names.set(id, name);
  }
  if (names.size < 50) throw Error('DLsite genre list missing');
  return names;
}

async function dlsite() {
  const languages = [['ja', 'ja_JP'], ['en', 'en_US'], ['zh', 'zh_CN']];
  const pages = await Promise.all(languages.map(async ([label, locale]) => {
    const names = new Map();
    for (const channel of ['maniax', 'pro']) {
      try {
        const page = await read(urls.dlsite + channel + '/genre/list/?locale=' + locale);
        for (const [id, name] of dlsiteGenres(page, locale.replace('_', '-'))) if (!names.has(id)) names.set(id, name);
      } catch {
        // Either official catalogue can still provide labels for this locale.
      }
    }
    if (names.size < 50) throw Error('DLsite locale unavailable: ' + locale);
    return [label, names];
  }));
  return joinLocales(pages);
}

async function steam() {
  const pages = await Promise.all([['en', 'english'], ['zh', 'schinese']].map(async ([label, locale]) => {
    const tags = JSON.parse(await read(urls.steam + locale));
    const names = new Map(tags.flatMap(row => Number.isSafeInteger(row?.tagid) && clean(row?.name) ? [[String(row.tagid), clean(row.name)]] : []));
    if (names.size < 50) throw Error('Steam tag list missing: ' + locale);
    return [label, names];
  }));
  return joinLocales(pages);
}

function mergeVNDB(profile, community, supplement) {
  const entries = new Map(profile.map(row => [row.id, { ...row }]));
  for (const row of community) {
    const prior = entries.get(row.id);
    entries.set(row.id, prior ? {
      ...prior, zh: row.zh, aliases: [...new Set([...(prior.aliases || []), ...(row.aliases || []), row.en])]
    } : { ...row });
  }
  const englishNames = new Set();
  const fallback = new Map(supplement.map(row => [fold(row.en), row.zh]));
  for (const row of entries.values()) {
    const names = [row.en, ...(row.aliases || [])].map(fold);
    names.forEach(name => englishNames.add(name));
    if (!row.zh) row.zh = names.map(name => fallback.get(name)).find(Boolean) || '';
  }
  return [...entries.values(), ...supplement.filter(row => !englishNames.has(fold(row.en)))];
}

module.exports = { ehtags, vndbCommunity, vndbProfile, vndbSupplement, mergeVNDB, dlsite, addDLsiteSupplement, steam };
