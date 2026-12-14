// The residents play the game (residentLife.ts): same answer everywhere, they only move forward, they pay what a player pays, and what other players see is well-formed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARS, HOMES, homePrice } from './data';
import { BUYABLE } from './homeGoal';
import { cityDayNumber } from './realClock';
import { LIFE_EPOCH, lifeOf, residentPosts, residentRanks, showOfLife, startOf } from './residentLife';
import { RESIDENT_COUNT } from './residents';
import { readShow } from './showOff';

const NOW = Date.UTC(2026, 10, 28, 22, 0, 0), DAY = 86400000;

test('the epoch is 2026-11-28 in Toronto, and everybody started before it', () => {
  assert.equal(cityDayNumber(NOW), LIFE_EPOCH);
  for (let i = 0; i < RESIDENT_COUNT; i++) assert.ok(startOf(i) < LIFE_EPOCH && startOf(i) >= LIFE_EPOCH - 121, String(i));
});

test('a life is the same every time, only moves forward, and adds up', () => {
  for (const i of [0, 7, 44, 150, 299]) {
    const a = lifeOf(i, NOW)!, b = lifeOf(i, NOW)!; assert.deepEqual(a, b);
    const later = lifeOf(i, NOW + 20 * DAY)!;
    assert.ok(later.day >= a.day, 'the day count never goes back'); assert.ok(later.owns.length >= a.owns.length && a.owns.every((h) => later.owns.includes(h)), 'homes are never lost');
    assert.ok(later.events.length >= a.events.length); assert.deepEqual(later.events.slice(0, a.events.length), a.events, 'the past does not change');
    for (const e of a.events) assert.ok(e.t <= NOW && e.day >= 1 && e.day <= a.day, JSON.stringify(e));
    for (const h of a.owns) assert.ok(BUYABLE.includes(h)); if (a.car) assert.ok(CARS[a.car]);
    assert.deepEqual(a.owns, BUYABLE.slice(0, a.owns.length), 'homes bought cheapest first, like the Home Plan');
    assert.ok(a.money >= 0, 'never spends what they do not have: ' + a.money);
    assert.equal(a.worth, Math.max(0, Math.round(a.money + a.owns.reduce((s, h) => s + homePrice(h), 0) + (a.car ? Math.round(CARS[a.car].price * 0.7) : 0) + a.plots * 80000 - a.loan)));
  }
  assert.equal(lifeOf(300, NOW), null); assert.equal(lifeOf(-1, NOW), null); assert.equal(lifeOf(1.5, NOW), null);
});

test('the town has a spread: newcomers, renters, homeowners, a few with cars', () => {
  const rk = residentRanks(NOW); assert.equal(rk.length, RESIDENT_COUNT);
  for (let k = 1; k < rk.length; k++) assert.ok(rk[k - 1].worth >= rk[k].worth);
  const owners = rk.filter((r) => r.show.homes > 0).length, cars = rk.filter((r) => r.show.car).length, fresh = rk.filter((r) => r.day <= 10).length;
  assert.ok(owners > 20 && owners < 250, 'owners ' + owners); assert.ok(cars > 0 && cars < 120, 'cars ' + cars); assert.ok(fresh > 0, 'some only just started');
  for (const r of rk) { assert.match(r.id, /^r\d+$/); assert.equal(r.on, false, 'never shown as online'); assert.deepEqual(readShow(r.show), r.show, 'a well-formed Show'); assert.ok(r.job.length <= 16); }
});

test('their posts: good news from their own game, everyday posts, nothing from the future, newest first', () => {
  const posts = residentPosts(NOW); assert.ok(posts.length > 10 && posts.length <= 40);
  for (let k = 1; k < posts.length; k++) assert.ok(posts[k - 1].t >= posts[k].t);
  for (const p of posts) {
    assert.ok(p.t <= NOW && p.t > NOW - 3 * DAY, p.id); assert.ok(p.text.length > 0 && !/undefined|NaN/.test(p.text), p.text); assert.ok(p.likes >= 0);
    assert.equal(p.uid, 'r' + p.resident); assert.equal(new Set(posts.map((x) => x.id)).size, posts.length);
  }
  const week = residentPosts(NOW, 7, 400); assert.ok(week.some((p) => p.tag === 'Good News'), 'someone bought something this week');
  for (const p of week.filter((x) => /bought "/.test(x.text))) assert.ok(Object.values(HOMES).some((h) => p.text.includes(`"${h.name}"`)), p.text);
  assert.deepEqual(residentPosts(NOW), posts, 'the same on every device');
  assert.deepEqual(showOfLife(lifeOf(0, NOW)!), residentRanks(NOW).find((r) => r.resident === 0)!.show);
});
