const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const text = value => typeof value === 'string' ? value.trim() : '';
const languageKey = language => ({ 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW', zh: 'zh-CN' }[language] || language);
const sameTitle = (a, b) => text(a).normalize('NFKC').toLowerCase() === text(b).normalize('NFKC').toLowerCase();

function vndbNames(row, entries = row.titles || []) {
  const original = entries.find(entry => entry.main) || entries.find(entry => entry.lang === row.olang);
  const names = Object.fromEntries(entries.filter(entry => text(entry.title) && /^[a-z]{2,3}(?:-[A-Za-z]{2,8})*$/.test(entry.lang))
    .map(entry => [languageKey(entry.lang), text(entry.title)]));
  return { ...names, original: text(original?.title) || text(row.alttitle) || text(row.title) };
}

function marketName(title, language, original) {
  title = text(title);
  if (!title || sameTitle(title, original)) return '';
  if (language === 'en' && (!/\p{Script=Latin}/u.test(title) || /[\p{Script=Han}\p{Script=Hangul}]/u.test(title) || kana.test(title))) return '';
  if (language.startsWith('zh') && (kana.test(title) || !/\p{Script=Han}/u.test(title))) return '';
  return title;
}

function releaseNames(releases, originals) {
  const names = new Map();
  const ranked = [...releases].sort((a, b) => Number(b.official) - Number(a.official) || Number(a.patch) - Number(b.patch) ||
    String(a.released).localeCompare(String(b.released)));
  for (const release of ranked) {
    if (release.vns?.length !== 1 || release.vns[0].rtype !== 'complete') continue;
    const id = release.vns[0].id;
    const work = originals.get(id);
    if (!work) continue;
    const found = names.get(id) || {};
    for (const entry of release.languages || []) {
      const language = languageKey(entry.lang);
      if (!['en', 'zh-CN', 'zh-TW'].includes(language) || work[language] || found[language] || entry.mtl) continue;
      const title = marketName(entry.title, language, work.original);
      if (!title || /(?:翻译补丁|漢化補丁|汉化补丁|汉化版|漢化版|translation patch|english patch|chinese patch|trial version|demo|体验版|特典|dlc|\bpatch\b)/iu.test(title)) continue;
      if (release.patch && language === 'en') continue;
      found[language] = title;
    }
    if (Object.keys(found).length) names.set(id, found);
  }
  return names;
}

function titleForLocale(row, locale) {
  const metadata = row.metadata || {};
  const names = metadata.localizedTitles || {};
  const localized = text(names[locale]) || (locale === 'zh-CN' ? text(names['zh-TW']) : '');
  if (localized) return localized;
  if (text(names.original)) return text(names.original);
  if (metadata.source === 'VNDB') {
    const legacy = (metadata.aliases || []).slice(1).find(name => kana.test(name));
    return text(legacy) || (kana.test(text(metadata.title)) ? text(metadata.title) : row.title);
  }
  return text(metadata.title) || row.title;
}

module.exports = { text, sameTitle, marketName, vndbNames, releaseNames, titleForLocale };
