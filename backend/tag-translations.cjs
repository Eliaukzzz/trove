const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { data } = require('./library.cjs');

const url = 'https://raw.githubusercontent.com/scooderic/exhentai-tags-chinese-translation/f97651aab1438cc3b330418752e5f3710cd9171f/dist/ehtags-cn.json';
const checksum = 'c858c86ff836516f048c1c7abac09179c88159f99730ed7e081bdfbe3e801765';
const cache = path.join(data, 'ehtags-cn.json');
let pending;

function readDictionary(bytes) {
  if (createHash('sha256').update(bytes).digest('hex') !== checksum) {
    throw Error('Tag dictionary checksum mismatch');
  }
  return JSON.parse(bytes);
}

async function load() {
  try {
    return readDictionary(await fs.readFile(cache));
  } catch {
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw Error('Could not download the tag dictionary');
    const bytes = Buffer.from(await response.arrayBuffer());
    const dictionary = readDictionary(bytes);
    try {
      await fs.mkdir(data, { recursive: true });
      const staged = cache + '.' + randomUUID() + '.tmp';
      try {
        await fs.writeFile(staged, bytes, { flag: 'wx' });
        await fs.rename(staged, cache);
      } finally {
        await fs.rm(staged, { force: true });
      }
    } catch {
      // The downloaded dictionary is still available for this session.
    }
    return dictionary;
  }
}

function tagTranslations() {
  return pending ??= load().catch(() => {
    pending = undefined;
    return [];
  });
}

module.exports = { tagTranslations };
