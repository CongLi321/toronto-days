import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CELLS_X, CELLS_Z, cellXZ } from './buildings';
import { hoodAt } from './housePrice';
import { locationId, locationLabel, timeline, venue, type ActivitySnapshot } from './admin/activity';
import { PresenceTable } from './admin/PresenceTable';

test('Shared venue IDs use the district and distinguish current doors from legacy signs', () => {
  assert.equal(venue('village', 'store'), 'Circle K · Parkdale');
  assert.equal(venue('tech', 'luckin'), 'Tim Hortons · Liberty Village');
  assert.equal(venue('airport', 'store'), 'Newsstand · Souvenirs (street sign) · Pearson Airport');
  assert.equal(venue('meisha', 'store'), 'Beach Shop · Swimwear (street sign) · Woodbine Beach');
  assert.match(venue('bay', 'tea'), /Bubble Tea & Smoothies/);
  assert.equal(venue('unknown', 'store'), 'Store · unknown');
  assert.equal(venue('constructor', 'store'), 'Store · constructor');
  assert.doesNotMatch(venue('yantian', 'seafood'), /street sign/);
  assert.equal(locationLabel({ scene: 'street:airport', at: 'p.airport.store.0' }), venue('airport', 'store'));
  assert.equal(locationLabel({ scene: 'street:airport', at: 'p.airport.store.1' }), 'Store · Pearson Airport · entrance 2');
});

test('Live locations resolve the same store key by district, as in the player history', () => {
  const snapshot = { asOf: 1734000000000, players: [
    { id: 'a', name: 'Pat', scene: 'street:airport', at: 'p.airport.store.0' },
  ] };
  const html = renderToStaticMarkup(createElement(PresenceTable, { snapshot, openUser() {} }));
  assert.match(html, /Newsstand · Souvenirs \(street sign\)/);
  assert.doesNotMatch(html, /Circle K/);
});

test('Street room labels use the in-game sign and one-based address while preserving the wire key', () => {
  const hall = { scene: 'street:cbd', at: 's.cbd.0' };
  assert.equal(locationLabel(hall), 'Osgoode Hall · Law Library · Financial District · No. 1');
  assert.equal(locationId(hall), 's.cbd.0');
  assert.equal(locationLabel({ ...hall, at: 's.cbd.999' }), 'Street building 999 · Financial District');
  assert.equal(locationLabel({ ...hall, at: 's.constructor.0' }), 'Street building 0 · constructor');
  assert.equal(locationId({ scene: 'room', at: '', homeOwner: 'Pat' }), 'room');
});

test('Map lots use the same neighbourhood grid as the game without inferring a tenant', () => {
  for (let x = 0; x < CELLS_X; x += 9) {
    for (let z = 0; z < CELLS_Z; z += 9) {
      const at = 't.' + x + '.' + z;
      const hood = hoodAt(...cellXZ(x, z));
      assert.equal(locationLabel({ scene: 'map', at }), 'Map building · Lot ' + x + '-' + z + ' · near ' + hood);
    }
  }
  assert.equal(locationLabel({ scene: 'map', at: 't.' + CELLS_X + '.0' }), 'Map building · Lot ' + CELLS_X + '-0');
});

test('Search matches room ID, street scene and readable street sign', () => {
  const snapshot: ActivitySnapshot = {
    asOf: 10, retentionDays: 30, limit: 300, plays: [],
    visits: [{ scene: 'street:cbd', at: 's.cbd.0', start: 0, end: null }],
  };
  for (const query of ['s.cbd.0', 'street:cbd', 'Law Library', 'Financial District']) {
    assert.equal(timeline(snapshot, 'all', '', query).length, 1, query);
  }
});
