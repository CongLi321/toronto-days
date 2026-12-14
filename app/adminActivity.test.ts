import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { elapsed, localDay, locationLabel, timeline, type ActivitySnapshot } from './admin/activity';
import { PlayerActivity } from './admin/PlayerActivity';

const midnight = Date.parse('2026-12-08T05:00:00Z');
const place = { scene: 'street:zhongying', at: 'p.zhongying.zymuseum.0' };
const snapshot: ActivitySnapshot = {
  asOf: midnight + 60000, retentionDays: 30, limit: 300,
  visits: [{ ...place, start: midnight - 60000, end: midnight + 1000 },
    { scene: 'room', at: '', homeOwner: '<Pat>', start: midnight + 2000, end: null }],
  plays: [
    { ...place, time: midnight - 200, kind: 'sport', key: 'act:u_raptors', phase: 'play', source: 'client' },
    { ...place, time: midnight + 300, kind: 'game', key: 'street:zhongying', phase: 'finish', score: 0, source: 'client' },
  ],
};

test('Owner sees named locations, private visits and unknown places without guessing', () => {
  assert.equal(locationLabel(place), 'Chinatown History Museum · Chinatown');
  assert.equal(locationLabel({ ...place, at: 'p.zhongying.zymuseum.1' }), 'Chinatown History Museum · Chinatown · entrance 2');
  assert.equal(locationLabel({ scene: 'street:cbd', at: '' }), 'Financial District · street');
  assert.equal(locationLabel({ scene: 'room', at: '', homeOwner: 'Pat' }), 'Pat’s home');
  assert.equal(locationLabel({ scene: 'map', at: 'h.480' }), 'Map house #480');
  assert.equal(locationLabel({ scene: 'unknown', at: '' }), 'Location unknown');
  assert.equal(elapsed(3661000), '1h 1m 1s');
  assert.equal(elapsed(-500), '0s');
});

test('Activity search, sorting and Toronto date filters include visits spanning midnight', () => {
  assert.equal(localDay(midnight - 1), '2026-12-07');
  assert.equal(localDay(Date.parse('2026-06-08T04:00:00Z')), '2026-06-08');
  assert.deepEqual(timeline(snapshot, 'all', '', '').map(row => row.kind), ['visit', 'game', 'sport', 'visit']);
  assert.deepEqual(timeline(snapshot, 'all', '2026-12-08', '').map(row => row.kind), ['visit', 'game', 'visit']);
  assert.equal(timeline(snapshot, 'sport', '', 'RAPTORS').length, 1);
  assert.equal(timeline(snapshot, 'visit', '2026-12-07', 'museum').length, 1);
  assert.equal(timeline(snapshot, 'all', '2026-12-07', 'finished').length, 0);
});

test('Activity renders live, escaped names, zero scores, separate saved totals and an honest empty state', () => {
  const render = (data: ActivitySnapshot) => renderToStaticMarkup(createElement(PlayerActivity, {
    snapshot: data, refresh() {}, saved: { fish: 2, places: [{ district: 'zhongying', place: 'zymuseum', count: 4 }] },
  }));
  const html = render(snapshot);
  assert.match(html, /Current location/);
  assert.match(html, /&lt;Pat&gt;/);
  assert.match(html, /Finished · 0\/100/);
  assert.match(html, /4 openings/);
  assert.match(html, /Recent sports/);
  const empty = render({ ...snapshot, visits: [], plays: [] });
  assert.match(empty, /2 fish caught/);
  assert.match(empty, /Earlier visits have no timestamps/);
  assert.doesNotMatch(empty, /Current location/);
});

test('A lifetime Circle K opening never becomes a current room or a deliberate visit', () => {
  const shop = { scene: 'street:village', at: 'p.village.store.0', start: midnight, end: midnight + 500 };
  const data: ActivitySnapshot = { ...snapshot, visits: [{ ...shop, entry: 'auto' }, { ...shop, start: midnight - 20 }], plays: [] };
  const html = renderToStaticMarkup(createElement(PlayerActivity, {
    snapshot: data, refresh() {}, saved: { fish: 0, places: [{ district: 'village', place: 'store', count: 2 }] },
  }));
  assert.match(html, /Last recorded location/);
  assert.doesNotMatch(html, /Current location/);
  assert.match(html, /Opened automatically on district arrival/);
  assert.match(html, /Entry method unknown/);
  assert.equal(timeline(data, 'visit', '', 'automatically').length, 1);
});

test('Owner can find an exact choice or match, without counting a selection as play', () => {
  const data: ActivitySnapshot = { ...snapshot, plays: [
    { ...place, time: midnight, kind: 'task', key: 'work:quiz:0', phase: 'selected', source: 'client', choice: 0, gameDay: 3 },
    { ...place, time: midnight + 1, kind: 'game', key: 'mp:gomoku', phase: 'selected', source: 'server', matchId: 'mini-Test42', round: 1 },
  ] };
  assert.equal(timeline(data, 'task', '', 'work:quiz:0').length, 1);
  assert.equal(timeline(data, 'task', '', 'two creams').length, 1);
  assert.equal(timeline(data, 'game', '', 'MINI-test42').length, 1);
  const html = renderToStaticMarkup(createElement(PlayerActivity, { snapshot: data, refresh() {}, progress: {
    dream: 'house', dreamDone: false, goal: null, origin: 'grad', job: null, errand: null, starter: {path:'square',step:0,ready:false},
    daily: { day: 2, ids: ['eat','work'], done: ['eat'], claimed: ['eat'], bonus:false },
    workProgress:null, xp:2, jobLv:0, jobShifts:0, shifts:0, dailyClears:0, stamps:0, achievements:0,
  } }));
  for (const value of ['Meet another player','starter:meetPlayer','Game day 3','daily:eat','Claimed','two creams','mini-Test42','Round 1',place.at]) assert.ok(html.includes(value), value);
  assert.doesNotMatch(html, /Recent games/);
});
