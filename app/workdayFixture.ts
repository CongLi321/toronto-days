import type { TestContext } from 'node:test';

/** Advance the real-world calendar independently of the game's simulated minutes. */
export function workCalendar(t: TestContext, start = '2026-11-09T17:00:00Z') {
  let now = Date.parse(start);
  t.mock.method(Date, 'now', () => now);
  return () => { now += 86_400_000; };
}
