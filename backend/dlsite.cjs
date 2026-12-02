const { load } = require('cheerio');
const { text } = require('./title-names.cjs');

const origin = 'https://www.dlsite.com';
const productId = /^(?:RJ|VJ)\d+$/i;
const floors = 'aix|ai|maniax|pro|home|soft|girls|bl|garumani';
const workPath = new RegExp(`^/(${floors})(?:-?touch)?/(work|announce)/=/product_id/((?:RJ|VJ)\\d+)(?:\\.html)?/?$`, 'i');

function dlsiteUrl(ref, floor = ref.startsWith('VJ') ? 'pro' : 'maniax', kind = 'work') {
  return `${origin}/${floor}/${kind}/=/product_id/${ref}.html`;
}

function dlsiteWork(input) {
  if (typeof input !== 'string') return null;
  const value = input.trim();
  if (productId.test(value)) return { ref: value.toUpperCase() };
  let url;
  try { url = new URL(value, origin); } catch { return null; }
  if (!['https:', 'http:'].includes(url.protocol) || !['www.dlsite.com', 'dlsite.com'].includes(url.host) || url.username || url.password) return null;
  const match = url.pathname.match(workPath);
  if (!match) return null;
  const [, floor, kind, id] = match;
  const ref = id.toUpperCase();
  return { ref, url: dlsiteUrl(ref, floor.toLowerCase(), kind.toLowerCase()) };
}

function dlsiteLink(ref, hint) {
  const work = dlsiteWork(hint);
  return work?.ref === ref && work.url ? work.url : dlsiteUrl(ref);
}

async function dlsitePage(request, ref, hint, locale) {
  const url = new URL(dlsiteLink(ref, hint));
  url.searchParams.set('locale', locale);
  const response = await request(url);
  const location = dlsiteWork(response.url);
  if (!location?.url || location.ref !== ref) return null;
  const $ = load(await response.text());
  const href = $('link[rel="canonical"]').attr('href');
  const canonical = href ? dlsiteWork(href) : location;
  const title = text($('#work_name').text());
  if (!title || !canonical?.url || canonical.ref !== ref) return null;
  return { $, title, url: canonical.url };
}

async function dlsiteProduct(request, ref, locale = 'ja_JP') {
  if (!productId.test(ref)) return null;
  const query = new URLSearchParams({ workno: ref, locale });
  const response = await request(`${origin}/maniax/api/=/product.json?${query}`, { redirect: 'error' });
  const data = await response.json();
  return Array.isArray(data) ? data.find(row => {
    const ids = [row?.product_id, row?.workno].filter(Boolean);
    return ids.length && ids.every(id => String(id).toUpperCase() === ref);
  }) || null : null;
}

function dlsiteProductUrl(product, ref, hint) {
  const floor = text(product.site_id);
  if (!new RegExp(`^(?:${floors})$`).test(floor)) return dlsiteLink(ref, hint);
  return dlsiteUrl(ref, floor, Number(product.is_ana) === 1 ? 'announce' : 'work');
}

function dlsiteProductTags(product) {
  const genres = Array.isArray(product.genres) ? product.genres : [];
  const decoded = genres.map(genre => [text(genre?.name), String(genre?.id ?? '')]).filter(([name]) => name);
  return {
    tags: [...new Set([text(product.work_type_string), ...decoded.map(([name]) => name)].filter(Boolean))],
    tagIds: Object.fromEntries(decoded.filter(([, id]) => /^\d+$/.test(id))),
    maker: text(product.maker_name)
  };
}

function dlsiteImage(product) {
  for (const value of [product.image_main?.url, product.image_thumb]) {
    const url = text(value);
    if (/^(?:https:)?\/\/img\.dlsite\.jp\/[^\s]+$/i.test(url)) return url.startsWith('//') ? 'https:' + url : url;
  }
  return '';
}

module.exports = { dlsiteWork, dlsiteLink, dlsitePage, dlsiteProduct, dlsiteProductUrl, dlsiteProductTags, dlsiteImage };
