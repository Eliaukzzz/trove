const assert = require('node:assert/strict');
const test = require('node:test');
const { search, apply } = require('../backend/metadata.cjs');
const { storeData } = require('../backend/catalog.cjs');

const ref = 'RJ99999999';
const url = `https://www.dlsite.com/aix/work/=/product_id/${ref}.html`;
const product = {
  product_id: ref, workno: ref, site_id: 'aix', work_name_masked: '月灯りの遺跡',
  maker_name: 'Example Circle', regist_date: '2025-04-21 00:00:00', age_category_string: 'adult',
  intro_s_masked: '<p>Explore the ruins.</p>', work_type_string: 'アクション',
  image_main: { url: '//img.dlsite.jp/mock-cover.jpg' }, genres: [{ name: 'ファンタジー', id: 16 }]
};

function response(url, body, type = 'text/html') {
  const result = new Response(body, { headers: { 'content-type': type } });
  Object.defineProperty(result, 'url', { value: String(url) });
  return result;
}

test('DLsite title search preserves the AI section and exact ID lookup supplies the public product fields', async t => {
  const mockFetch = t.mock.method(global, 'fetch', async input => {
    const endpoint = new URL(input);
    assert.equal(endpoint.hostname, 'www.dlsite.com');
    if (endpoint.pathname === '/maniax/fsr') return response(endpoint, `<a href="${url}">${product.work_name_masked}</a>`);
    if (endpoint.pathname === '/maniax/api/=/product.json') {
      assert.equal(endpoint.searchParams.get('workno'), ref);
      return response(endpoint, JSON.stringify([product]), 'application/json');
    }
    assert.equal(endpoint.pathname, new URL(url).pathname);
    return response('https://login.dlsite.com/login', '<title>Login</title>');
  });
  const [candidate] = await search(product.work_name_masked, 'DLsite');
  assert.equal(candidate.url, url);
  const [details] = await search(url.replace(/\.html$/, ''), 'VNDB');
  assert.equal(details.source, 'DLsite');
  assert.equal(details.developer, product.maker_name);
  assert.equal(details.release, '2025-04-21');
  assert.equal(details.description, 'Explore the ruins.');
  assert.equal(details.artUrl, 'https://img.dlsite.jp/mock-cover.jpg');
  assert.equal(details.artSafe, false);

  const store = await storeData({ source: 'DLsite', ref, url });
  assert.deepEqual(store.tags, ['アクション', 'ファンタジー']);
  assert.deepEqual(store.tagIds, { ファンタジー: '16' });

  mockFetch.mock.mockImplementation(async input => {
    const endpoint = new URL(input);
    if (endpoint.hostname === 'img.dlsite.jp') return new Response('', { status: 404 });
    if (endpoint.pathname === '/maniax/api/=/product.json') return response(endpoint, JSON.stringify([product]), 'application/json');
    assert.equal(endpoint.pathname, new URL(url).pathname);
    const language = endpoint.searchParams.get('locale').replace('_', '-');
    return response(endpoint, `<html lang="${language}"><link rel="canonical" href="${url}"><h1 id="work_name">${product.work_name_masked}</h1></html>`);
  });
  const game = { id: 'test', title: 'My import', folder: 'Games/ACT/Import', launch: 'Games/ACT/Import/Game.exe' };
  const result = await apply({ directory: '.', get: () => game, write: row => row }, game.id, candidate);
  assert.equal(result.launch, game.launch);
  assert.equal(result.metadata.url, url);
  assert.deepEqual(result.metadata.localizedTitles, { original: product.work_name_masked, ja: product.work_name_masked });
  assert.equal(result.catalog.stores[0].tags.length, 2);
});

test('a login response and an unrelated product cannot be matched to a DLsite ID', async t => {
  t.mock.method(global, 'fetch', async input => {
    const endpoint = new URL(input);
    if (endpoint.pathname === '/maniax/api/=/product.json') {
      return response(endpoint, JSON.stringify([{ ...product, product_id: 'RJ88888888' }]), 'application/json');
    }
    return response('https://login.dlsite.com/login', `<link rel="canonical" href="${url}"><h1 id="work_name">Login</h1>`);
  });
  await assert.rejects(search(ref, 'DLsite'), /未返回可核对的公开作品资料/);
});

test('DLsite can still read an ordinary public product page when structured metadata is empty', async t => {
  const standard = 'https://www.dlsite.com/pro/work/=/product_id/VJ99999999.html';
  t.mock.method(global, 'fetch', async input => {
    const endpoint = new URL(input);
    if (endpoint.pathname === '/maniax/api/=/product.json') return response(endpoint, '[]', 'application/json');
    assert.equal(endpoint.pathname, new URL(standard).pathname);
    return response(endpoint, `<html lang="ja-JP"><h1 id="work_name">海辺の町</h1>
      <dl><dt>ブランド名</dt><dd>Example Brand</dd><dt>発売日</dt><dd>2025年5月3日</dd></dl></html>`);
  });
  const [details] = await search('VJ99999999', 'DLsite');
  assert.equal(details.url, standard);
  assert.equal(details.title, '海辺の町');
  assert.equal(details.developer, 'Example Brand');
  assert.equal(details.release, '2025-05-03');
});
