const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { data } = require('./library.cjs');
const sources = require('./tag-translation-sources.cjs');

const interval = 7 * 24 * 60 * 60 * 1000;
const legacyChecksum = 'c858c86ff836516f048c1c7abac09179c88159f99730ed7e081bdfbe3e801765';
const dictionaries = [
  ['ehtags', 'E-Hentai / ExHentai', 100],
  ['vndbCommunity', 'VNDB Chinese Translation', 50],
  ['vndbProfile', 'VNDB Profile Search', 1000],
  ['vndbSupplement', 'VNDBTranslatorLib', 150],
  ['dlsite', 'DLsite', 100],
  ['steam', 'Steam', 100]
];
let pending;

async function legacyEhtags() {
  try {
    const bytes = await fs.readFile(path.join(data, 'ehtags-cn.json'));
    if (createHash('sha256').update(bytes).digest('hex') === legacyChecksum) return JSON.parse(bytes);
  } catch {
    // Older installations may only have the original glossary cache.
  }
  return [];
}

function retainAliases(rows, previous) {
  const byId = new Map(previous.filter(row => row.id).map(row => [row.id, row]));
  return rows.map(row => {
    const old = byId.get(row.id);
    if (!old) return row;
    const labels = [row.en, row.zh, row.ja].filter(Boolean);
    const aliases = [...new Set([...(old.aliases || []), old.en, old.zh, old.ja, ...(row.aliases || [])])]
      .filter(name => name && !labels.includes(name)).slice(-12);
    return aliases.length ? { ...row, aliases } : row;
  });
}

async function writeCache(file, rows) {
  await fs.mkdir(data, { recursive: true });
  const staged = file + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(staged, JSON.stringify({ checkedAt: Date.now(), rows }), { flag: 'wx' });
    await fs.rename(staged, file);
  } finally {
    await fs.rm(staged, { force: true });
  }
}

async function loadDictionary(key, name, minimum, force, cachedOnly) {
  const file = path.join(data, 'tag-dictionary-v1-' + key + '.json');
  let cached;
  try {
    const parsed = JSON.parse(await fs.readFile(file, 'utf8'));
    if (Array.isArray(parsed?.rows) && parsed.rows.length >= minimum && Number.isFinite(parsed.checkedAt)) cached = parsed;
  } catch {
    // A failed or missing cache does not prevent downloading a fresh version.
  }
  if (cachedOnly) return { rows: cached?.rows || (key === 'ehtags' ? await legacyEhtags() : []) };
  if (!force && cached && Date.now() - cached.checkedAt < interval) return { rows: cached.rows };
  try {
    const fresh = await sources[key]();
    if (fresh.length < Math.max(minimum, (cached?.rows.length || 0) * 0.8)) throw Error('Dictionary is incomplete');
    const rows = retainAliases(fresh, cached?.rows || []);
    await writeCache(file, rows).catch(() => {});
    return { rows };
  } catch {
    return { rows: cached?.rows || (key === 'ehtags' ? await legacyEhtags() : []), unavailable: name };
  }
}

async function load(force, cachedOnly = false) {
  const entries = await Promise.all(dictionaries.map(([key, name, minimum]) => loadDictionary(key, name, minimum, force, cachedOnly)));
  const [ehtags, community, profile, supplement, dlsite, steam] = entries;
  return {
    ehtags: ehtags.rows, vndb: sources.mergeVNDB(profile.rows, community.rows, supplement.rows),
    dlsite: sources.addDLsiteSupplement(dlsite.rows), steam: steam.rows,
    unavailable: entries.map(entry => entry.unavailable).filter(Boolean)
  };
}

function tagTranslations(force = false, cachedOnly = false) {
  if (cachedOnly === true) return load(false, true);
  return pending ??= load(force === true).finally(() => { pending = undefined; });
}

module.exports = { tagTranslations };
