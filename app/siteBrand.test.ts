import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { schema } from './homeSearch';
import manifest from './manifest';
import sitemap from './sitemap';
import { favicon, logoPath, profiles } from './siteBrand';

test('search, the image sitemap and the installed app share the permanent logo', () => {
  const publisher = schema['@graph'].find(item => item['@type'] === 'Organization');
  assert.ok(publisher && 'logo' in publisher);
  assert.equal(publisher.logo, 'https://torontodays.com/promo/toronto-days/icon.png');
  const images = sitemap().find(page => page.url === 'https://torontodays.com/')?.images;
  assert.equal(images?.filter(image => image === publisher.logo).length, 1);
  assert.ok(manifest().icons?.some(icon => icon.src === logoPath && icon.sizes === '512x512'));
  assert.deepEqual(publisher.sameAs, profiles.map(profile => profile.url));
  assert.ok(publisher.sameAs.includes('https://www.reddit.com/user/TorontoDays/'));
  assert.ok(publisher.sameAs.every(url => url.startsWith('https://') && !url.includes('?')));
});

test('public PNG sizes match the favicon and publisher metadata', () => {
  assert.deepEqual(favicon, { url: '/favicon-96x96.png', type: 'image/png', sizes: '96x96' });
  for (const [path, size] of [[favicon.url, 96], [logoPath, 512]] as const) {
    const bytes = readFileSync('public' + path);
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16), size);
    assert.equal(bytes.readUInt32BE(20), size);
  }
});
