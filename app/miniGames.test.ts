// Phone mini-games: the rules, the AI, invite links and the capped mood reward (all pure, see miniGames.ts),
// plus the server's room bookkeeping (server/minirooms.mjs) and the wiring into the phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyMove, c4Ai, c4Drop, c4Land, c4Line, c4Winner, C4_H, C4_W, cleanCode, CODE_RE, firstOf, inviteUrl, memAi, memDeck, MEM_ICONS, MEM_N, memUp, MINI, newCode, newMini, parseInvite, replay, rewardFor, rewardsLeft, REWARD_PER_DAY, seeded, tttAi, tttLine, tttWinner, WIN_FUN, DRAW_FUN, type MiniState, type Seat } from './miniGames';
import { createMiniRooms, MINI_CODE, MINI_GAMES, MINI_IDLE_MS, MINI_MAX_MOVES, MINI_PER_USER } from '../server/minirooms.mjs';

const src = (p: string) => readFileSync(join(import.meta.dirname, p), 'utf8');

test('tic-tac-toe: rows, columns, diagonals, draw, still going', () => {
  assert.equal(tttWinner([1, 1, 1, 0, 2, 2, 0, 0, 0]), 1);
  assert.equal(tttWinner([2, 1, 1, 2, 1, 0, 2, 0, 0]), 2);
  assert.equal(tttWinner([1, 2, 2, 0, 1, 0, 0, 0, 1]), 1);
  assert.equal(tttWinner([0, 0, 2, 1, 2, 1, 2, 0, 1]), 2);
  assert.deepEqual(tttLine([0, 0, 2, 1, 2, 1, 2, 0, 1]), [2, 4, 6]);
  assert.equal(tttWinner([1, 2, 1, 1, 2, 2, 2, 1, 1]), 3, 'full board, no line');
  assert.equal(tttWinner([1, 2, 0, 0, 0, 0, 0, 0, 0]), 0);
  assert.deepEqual(tttLine(Array(9).fill(0)), []);
});

test('tic-tac-toe: the AI at full strength never loses, whoever starts and whatever the other side plays', () => {
  /* Walk every line of play the opponent could choose; the AI answers with each of its equally-best moves in turn (rnd forced to both ends) */
  let games = 0;
  const walk = (b: number[], turn: Seat, ai: Seat, rnd: () => number) => {
    const w = tttWinner(b);
    if (w) { games++; assert.notEqual(w, ai === 1 ? 2 : 1, 'the AI lost: ' + b.join('')); return; }
    if (turn === ai) { const i = tttAi(b, ai, 0, rnd); assert.ok(i >= 0 && b[i] === 0, 'AI move is an empty cell'); const c = b.slice(); c[i] = ai; walk(c, turn === 1 ? 2 : 1, ai, rnd); return; }
    for (let i = 0; i < 9; i++) { if (b[i]) continue; const c = b.slice(); c[i] = turn; walk(c, turn === 1 ? 2 : 1, ai, rnd); }
  };
  for (const ai of [1, 2] as Seat[]) for (const rnd of [() => 0, () => 0.999]) walk(Array(9).fill(0), 1, ai, rnd);
  assert.ok(games > 500, 'walked ' + games + ' finished games');
});

test('tic-tac-toe: the AI takes a win, blocks a loss, and the easygoing one can slip', () => {
  assert.equal(tttAi([2, 2, 0, 1, 1, 0, 0, 0, 0], 2), 2, 'wins rather than blocks');
  assert.equal(tttAi([1, 1, 0, 0, 2, 0, 0, 0, 0], 2), 2, 'blocks');
  assert.equal(tttAi([1, 1, 1, 0, 2, 0, 2, 0, 0], 2), -1, 'game over: no move');
  /* slip = 1 with rnd pinned to 0: plays the first empty cell even though it loses to it */
  assert.equal(tttAi([0, 0, 0, 1, 1, 0, 2, 0, 0], 2, 1, () => 0), 0);
});

test('connect four: discs fall to the bottom, stack, and a full column refuses', () => {
  let b: number[] = Array(C4_W * C4_H).fill(0);
  assert.equal(c4Land(b, 3), 5 * C4_W + 3, 'lands on the bottom row');
  const d1 = c4Drop(b, 3, 1)!; assert.equal(d1.at, 38); assert.equal(d1.board[38], 1); assert.equal(b[38], 0, 'the old board is untouched');
  b = d1.board; const d2 = c4Drop(b, 3, 2)!; assert.equal(d2.at, 31, 'stacks on top'); b = d2.board;
  for (let k = 0; k < 4; k++) b = c4Drop(b, 3, 1)!.board;
  assert.equal(c4Drop(b, 3, 2), null, 'column full'); assert.equal(c4Land(b, 3), -1);
  for (const bad of [-1, 7, 1.5, NaN]) assert.equal(c4Land(b, bad), -1, 'column ' + bad);
});

test('connect four: four in a row wins across, up, and both diagonals; a full board with no line is a draw', () => {
  const play = (cols: number[]) => { let b: number[] = Array(42).fill(0), who: Seat = 1; for (const c of cols) { b = c4Drop(b, c, who)!.board; who = who === 1 ? 2 : 1; } return b; };
  assert.equal(c4Winner(play([0, 0, 1, 1, 2, 2, 3])), 1, 'across');
  assert.equal(c4Winner(play([0, 1, 0, 1, 0, 1, 6, 1])), 2, 'up');
  assert.equal(c4Winner(play([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3])), 1, 'rising diagonal');
  assert.equal(c4Winner(play([6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3])), 1, 'falling diagonal');
  assert.equal(c4Line(play([0, 0, 1, 1, 2, 2, 3])).length, 4);
  assert.equal(c4Winner(play([0, 0, 1, 1, 2, 2])), 0, 'three is not enough');
  /* Stripes of two, flipped every row, so no four ever lines up */
  const rows = ['1122112', '2211221', '1122112', '2211221', '1122112', '2211221'];
  const full = rows.join('').split('').map(Number);
  assert.equal(c4Winner(full), 3);
});

test('connect four: the AI takes a winning drop, blocks a three, and always plays a legal column', () => {
  const play = (cols: number[]) => { let b: number[] = Array(42).fill(0), who: Seat = 1; for (const c of cols) { b = c4Drop(b, c, who)!.board; who = who === 1 ? 2 : 1; } return b; };
  assert.equal(c4Ai(play([0, 1, 0, 1, 0, 1, 6]), 2), 1, 'finishes its own column of three');
  assert.ok([2, 6].includes(c4Ai(play([3, 3, 4, 4, 5]), 2)), 'blocks one end of an open three even though the other end still wins');
  assert.equal(c4Ai(play([0, 6, 0, 6, 0]), 2), 0, 'blocks a column of three');
  /* A whole game against a random player: every AI move lands, and the game ends */
  const r = seeded('c4-test'); let b: number[] = Array(42).fill(0), turn: Seat = 1, n = 0;
  while (!c4Winner(b) && n++ < 42) {
    let col: number; if (turn === 2) col = c4Ai(b, 2, 3, r); else { do col = Math.floor(r() * 7); while (c4Land(b, col) < 0); }
    const d = c4Drop(b, col, turn); assert.ok(d, 'legal column ' + col); b = d!.board; turn = turn === 1 ? 2 : 1;
  }
  assert.ok(c4Winner(b) > 0, 'the game finished');
  assert.equal(c4Ai(b, 2), -1, 'no move once it is over');
});

test('pairs: the deck is two of each icon, the same for the same seed', () => {
  const d = memDeck('ROOM22:0'); assert.equal(d.length, MEM_N); assert.equal(MEM_N, 12);
  for (let i = 0; i < MEM_ICONS.length; i++) assert.equal(d.filter((x) => x === i).length, 2, 'icon ' + i);
  assert.deepEqual(memDeck('ROOM22:0'), d);
  assert.notDeepEqual(memDeck('ROOM22:1'), d, 'a rematch reshuffles');
});

test('pairs: a match scores and keeps the turn, a miss passes it and stays face up until the next flip', () => {
  let s = newMini('mem', 'seed', 1);
  const mate = (i: number) => s.deck.findIndex((v, j) => j !== i && v === s.deck[i]);
  const odd = (i: number) => s.deck.findIndex((v) => v !== s.deck[i]);
  s = applyMove(s, 1, 0)!; assert.equal(s.pick, 0); assert.ok(memUp(s, 0)); assert.equal(s.turn, 1);
  assert.equal(applyMove(s, 1, 0), null, 'cannot flip the same card twice');
  assert.equal(applyMove(s, 2, 1), null, 'not their turn');
  const m = mate(0); s = applyMove(s, 1, m)!;
  assert.deepEqual([s.cells[0], s.cells[m], s.score[0], s.turn, s.pick], [1, 1, 1, 1, -1], 'pair found, same player goes again');
  assert.equal(applyMove(s, 1, 0), null, 'found cards are out of play');
  const a = s.cells.findIndex((v) => !v), bad = s.deck.findIndex((v, j) => !s.cells[j] && v !== s.deck[a]);
  s = applyMove(s, 1, a)!; s = applyMove(s, 1, bad)!;
  assert.equal(s.turn, 2); assert.deepEqual(s.miss, [a, bad]); assert.ok(memUp(s, a) && memUp(s, bad)); assert.equal(s.cells[a], 0);
  const c = s.cells.findIndex((v, j) => !v && j !== a && j !== bad); s = applyMove(s, 2, c)!;
  assert.deepEqual(s.miss, [], 'the missed pair turns back over on the next flip'); assert.ok(!memUp(s, a));
  void odd;
});

test('pairs: a game played to the end names the right winner, and the AI with a perfect memory never misses a known pair', () => {
  let s = newMini('mem', 'finish', 1);
  /* Seat 1 knows the whole deck and clears the table */
  while (!s.winner) { const i = s.pick >= 0 ? s.deck.findIndex((v, j) => j !== s.pick && v === s.deck[s.pick]) : s.cells.findIndex((v) => !v); s = applyMove(s, s.turn, i)!; }
  assert.equal(s.winner, 1); assert.deepEqual(s.score, [6, 0]); assert.equal(s.n, 12);
  /* The AI, having seen every card */
  let t = newMini('mem', 'ai', 2); const all = new Set(Array.from({ length: MEM_N }, (_, i) => i));
  while (!t.winner) { const i = memAi(t, all, () => 0.5); const nx = applyMove(t, 2, i); assert.ok(nx, 'legal flip ' + i); t = nx!; }
  assert.deepEqual(t.score, [0, 6]); assert.equal(t.winner, 2);
  /* With no memory it still only ever picks a face-down card */
  let u = newMini('mem', 'blind', 2); const r = seeded('blind'); let guard = 0;
  while (!u.winner && guard++ < 400) { const i = memAi(u, new Set(), r); const nx = applyMove(u, u.turn, i); assert.ok(nx, 'legal flip ' + i); u = { ...nx!, turn: 2 }; }
  assert.ok(u.winner, 'finished by luck alone');
  assert.equal(memAi(u, all), -1);
  /* Even split is a draw */
  const tie: MiniState = { ...newMini('mem', 'tie', 1) }; let v = tie; let turn: Seat = 1;
  for (let pair = 0; pair < 6; pair++) { const a = v.cells.findIndex((x) => !x), b = v.deck.findIndex((x, j) => j !== a && x === v.deck[a]); v = applyMove({ ...v, turn }, turn, a)!; v = applyMove(v, turn, b)!; turn = turn === 1 ? 2 : 1; }
  assert.deepEqual(v.score, [3, 3]); assert.equal(v.winner, 3);
});

test('one state for all games: turns alternate, moves out of turn or after the end are refused', () => {
  let s = newMini('ttt');
  assert.equal(applyMove(s, 2, 0), null, 'seat 2 cannot open');
  s = applyMove(s, 1, 4)!; assert.equal(s.turn, 2); assert.equal(s.last, 4);
  for (const bad of [4, 9, -1, 1.5, NaN]) assert.equal(applyMove(s, 2, bad), null, 'move ' + bad);
  for (const [seat, i] of [[2, 0], [1, 3], [2, 1], [1, 5]]) s = applyMove(s, seat, i)!;
  assert.equal(s.winner, 1); assert.equal(applyMove(s, 2, 8), null, 'game over');
  let c = newMini('c4', '', 2);
  assert.equal(c.turn, 2); c = applyMove(c, 2, 6)!; assert.equal(c.cells[41], 2); assert.equal(c.last, 41);
  assert.equal(applyMove(c, 1, 7), null, 'no column 7');
  assert.equal(firstOf(0), 1); assert.equal(firstOf(1), 2); assert.equal(firstOf(2), 1);
});

test('replay: both phones rebuild the same game from the server\'s move list, skipping anything not allowed', () => {
  const moves = [[1, 4], [1, 0] /* out of turn */, [2, 0], [2, 1] /* out of turn */, [1, 4] /* taken */, [1, 3], 'junk', [2, 99], [2, 8], [1, 5]];
  const s = replay('ttt', 'ROOM22', 0, moves);
  assert.deepEqual(s.cells, [2, 0, 0, 1, 1, 1, 0, 0, 2]); assert.equal(s.winner, 1); assert.equal(s.n, 5);
  assert.deepEqual(replay('ttt', 'ROOM22', 0, moves), s, 'same list, same game');
  assert.equal(replay('ttt', 'ROOM22', 1, [[1, 4]]).n, 0, 'round 1 is opened by seat 2');
  assert.equal(replay('c4', 'ROOM22', 1, [[2, 3], [1, 3]]).cells[31], 1);
  assert.deepEqual(replay('mem', 'ROOM22', 0, null).deck, memDeck('ROOM22:0'), 'the deck comes from the room code and the round');
  assert.equal(replay('mem', 'ROOM22', 0, 'nope').n, 0);
});

test('invite links: built from the page address, read back, and anything malformed is refused', () => {
  const code = newCode(seeded('code')); assert.match(code, CODE_RE);
  for (let i = 0; i < 50; i++) assert.match(newCode(), CODE_RE);
  assert.equal(inviteUrl('http://localhost:3000/', 'ttt', 'KM7T2Q'), 'http://localhost:3000/?game=ttt&room=KM7T2Q');
  assert.equal(inviteUrl('https://example.ca/play?game=c4&room=AAAAAA#top', 'mem', 'KM7T2Q'), 'https://example.ca/play?game=mem&room=KM7T2Q', 'an old query is not carried along');
  assert.deepEqual(parseInvite('?game=c4&room=KM7T2Q'), { game: 'c4', code: 'KM7T2Q' });
  assert.deepEqual(parseInvite('?utm=x&room=km7t2q&game=mem'), { game: 'mem', code: 'KM7T2Q' }, 'lower case is fine');
  for (const bad of ['', '?game=ttt', '?room=KM7T2Q', '?game=chess&room=KM7T2Q', '?game=ttt&room=KM7T2', '?game=ttt&room=KM7T2Q9', '?game=ttt&room=KM0T2Q', '?game=ttt&room=<script>', '?game=__proto__&room=KM7T2Q']) assert.equal(parseInvite(bad), null, bad);
  assert.equal(cleanCode(' km7-t2q '), 'KM7T2Q'); assert.equal(cleanCode('KM7T2O'), '', 'no letter O'); assert.equal(cleanCode(['KM7T2Q']), ''); assert.equal(cleanCode(null), '');
  assert.equal(String(MINI_CODE), String(CODE_RE), 'the server accepts exactly the codes the phone makes');
  assert.deepEqual([...MINI_GAMES].sort(), MINI.map((g) => g.id).sort(), 'the server knows the same games');
});

test('mood reward: wins and draws pay a little, at most three times an in-game day, never for a loss', () => {
  assert.equal(rewardsLeft(null, 5), REWARD_PER_DAY);
  let log = null as ReturnType<typeof rewardFor>['log'] | null; let total = 0;
  for (let i = 0; i < 10; i++) { const r = rewardFor(log, 5, 'win'); total += r.fun; log = r.log; }
  assert.equal(total, REWARD_PER_DAY * WIN_FUN, 'ten wins in a day pay for three'); assert.ok(total <= 30, 'modest');
  assert.equal(rewardsLeft(log, 5), 0);
  assert.equal(rewardFor(log, 6, 'draw').fun, DRAW_FUN, 'a new day starts over');
  const loss = rewardFor(null, 5, 'loss'); assert.equal(loss.fun, 0); assert.equal(rewardsLeft(loss.log, 5), REWARD_PER_DAY, 'a loss does not use up a boost');
  for (const junk of [{ day: 5, n: NaN }, { day: 5, n: -4 }, { day: 5, n: Infinity }]) assert.ok(rewardsLeft(junk, 5) >= 0 && rewardsLeft(junk, 5) <= REWARD_PER_DAY);
});

test('server rooms: two seats, moves only from members and only once both sat down, rematch, leaving, expiry', () => {
  const R = createMiniRooms(); const t0 = 1_000_000;
  const a = R.join('ua', { code: 'KM7T2Q', game: 'c4' }, t0); assert.ok(a.room); assert.deepEqual(a.room.seats, ['ua', '']);
  assert.equal(R.move('ua', { code: 'KM7T2Q', round: 0, i: 3 }, t0), null, 'nobody to play yet');
  assert.equal(R.join('ub', { code: 'KM7T2Q', game: 'ttt' }, t0).room.game, 'c4', 'the room keeps its game');
  assert.equal(R.join('ub', { code: 'KM7T2Q', game: 'ttt' }, t0).room.seats[1], 'ub', 'coming back keeps the seat');
  assert.equal(R.join('uc', { code: 'KM7T2Q', game: 'c4' }, t0).fail, 'full');
  assert.ok(R.move('ua', { code: 'KM7T2Q', round: 0, i: 3 }, t0));
  assert.equal(R.move('uc', { code: 'KM7T2Q', round: 0, i: 3 }, t0), null, 'not a member');
  for (const bad of [{ i: -1 }, { i: 42 }, { i: 2.5 }, { i: '3' }, { i: [3] }, { i: null }, { i: 3, round: 1 }, { i: 3, round: '0' }, { i: 3, code: 'km7t2q' }, { i: 3, code: ['KM7T2Q'] }, { i: 3, code: '__proto__' }]) assert.equal(R.move('ub', { code: 'KM7T2Q', round: 0, ...bad }, t0), null, JSON.stringify(bad));
  assert.equal(R.move('ub', null, t0), null);
  assert.deepEqual(R.rooms.get('KM7T2Q').moves, [[1, 3]]);
  const v = R.view(R.rooms.get('KM7T2Q'), 'ub', (id: string) => (id === 'ua' ? 'Ada' : ''));
  assert.deepEqual(v, { t: 'mini.state', code: 'KM7T2Q', game: 'c4', seat: 2, names: ['Ada', 'Player'], round: 0, moves: [[1, 3]] });
  /* The move list cannot grow without end */
  for (let i = 0; i < MINI_MAX_MOVES + 20; i++) R.move('ub', { code: 'KM7T2Q', round: 0, i: 0 }, t0);
  assert.equal(R.rooms.get('KM7T2Q').moves.length, MINI_MAX_MOVES);
  assert.ok(R.again('ub', { code: 'KM7T2Q', round: 0 }, t0)); assert.equal(R.again('ua', { code: 'KM7T2Q', round: 0 }, t0), null, 'the second tap is for a round that is already over');
  assert.deepEqual([R.rooms.get('KM7T2Q').round, R.rooms.get('KM7T2Q').moves.length], [1, 0]);
  assert.equal(R.again('ua', { code: 'KM7T2Q', round: 1 }, t0), null, 'no rematch before anything was played');
  assert.equal(R.again('uc', { code: 'KM7T2Q', round: 1 }, t0), null);
  /* Leaving frees the seat; the last one out closes the room */
  assert.equal(R.leave('uc', { code: 'KM7T2Q' }), null);
  assert.deepEqual(R.leave('ua', { code: 'KM7T2Q' }).seats, ['', 'ub']);
  assert.equal(R.join('uc', { code: 'KM7T2Q', game: 'c4' }, t0).room.seats[0], 'uc');
  R.leave('uc', { code: 'KM7T2Q' }); assert.equal(R.leave('ub', { code: 'KM7T2Q' }), null); assert.equal(R.rooms.size, 0);
  /* Bad sit-downs open nothing */
  for (const bad of [{ code: 'KM7T2Q', game: 'chess' }, { code: 'KM7T2Q' }, { code: 'short', game: 'ttt' }, { code: 123456, game: 'ttt' }, { code: '__proto__', game: 'ttt' }, null, 'x']) assert.equal(R.join('ua', bad, t0).fail, 'bad', JSON.stringify(bad));
  assert.equal(R.join('', { code: 'KM7T2Q', game: 'ttt' }, t0).fail, 'bad'); assert.equal(R.rooms.size, 0);
  /* One player sits in at most a few rooms: opening another gets them up from the stalest */
  const codes = ['AAAAAA', 'BBBBBB', 'CCCCCC', 'DDDDDD'];
  codes.forEach((code, i) => R.join('ua', { code, game: 'ttt' }, t0 + i));
  assert.equal(R.rooms.size, MINI_PER_USER); assert.ok(!R.rooms.has('AAAAAA'));
  /* Idle rooms go; a fresh one stays; an expired code can be opened again from scratch */
  R.join('ub', { code: 'DDDDDD', game: 'ttt' }, t0 + MINI_IDLE_MS); R.move('ub', { code: 'DDDDDD', round: 0, i: 1 }, t0 + MINI_IDLE_MS);
  assert.equal(R.sweep(t0 + MINI_IDLE_MS + 10), 2); assert.deepEqual([...R.rooms.keys()], ['DDDDDD']);
  const again = R.join('ux', { code: 'DDDDDD', game: 'mem' }, t0 + MINI_IDLE_MS * 3);
  assert.deepEqual([again.room.game, again.room.seats, again.room.moves.length], ['mem', ['ux', ''], 0], 'a stale room is not joined, a new one is opened');
  /* A deleted account is taken out everywhere */
  R.join('uy', { code: 'DDDDDD', game: 'mem' }, t0 + MINI_IDLE_MS * 3);
  assert.deepEqual(R.drop('ux').map((r: { seats: string[] }) => r.seats), [['', 'uy']]);
});

test('wiring: the phone opens Games on the mini-games, invites open the phone, and the server relays through minirooms', () => {
  const phone = src('phone/Phone.tsx');
  assert.ok(phone.includes("{ id: 'game', name: 'Games', icon: '🎮', color: '#16864f' }"), 'the app is on the home screen');
  assert.ok(phone.includes("import GamesApp from './MiniGames';") && phone.includes('<GamesApp back={back} startWith={peer} />'), 'tapping it opens GamesApp');
  assert.ok(phone.includes("if (readInviteFromAddress()) openPhone('game');"), 'an invite link opens the phone on Games');
  /* Still exactly two pages of icons: the mini-games moved into the existing Games icon instead of adding a 25th */
  assert.equal([...phone.matchAll(/{ id: '([a-z]+)', name: '/g)].length, 28);
  const app = src('phone/MiniGames.tsx');
  for (const g of MINI) assert.ok(g.name.length > 3 && g.blurb.length > 8, g.id);
  assert.equal(MINI.length, 3);
  assert.ok(app.includes('Play vs AI') && app.includes('Invite a friend') && app.includes('<GameRoom'), 'both ways to play, and the board games are still reachable');
  assert.ok(app.includes("bump('fun', r.fun)") && !/\bpay\(|money/.test(app.replace(/No money on the table|never money/g, '')), 'pays Fun only, never touches money');
  assert.ok(!/[一-鿿]/.test(app + src('miniGames.ts') + src('miniNet.ts')), 'player-facing text is English');
  const server = readFileSync(join(import.meta.dirname, '../server/index.mjs'), 'utf8');
  for (const t of ['mini.join', 'mini.move', 'mini.again', 'mini.leave']) assert.ok(server.includes(`'${t}'(ws, u, m)`), t + ' handler');
  assert.ok(server.includes("t.startsWith('mini.') ? 'mini'") && /mini: \d+ \}/.test(server), 'rate limited as its own kind');
  const net = src('miniNet.ts');
  for (const t of ['mini.join', 'mini.move', 'mini.again', 'mini.leave']) assert.ok(net.includes(`t: '${t}'`), 'the phone sends ' + t);
  assert.ok(net.includes("onMsg.set('mini.state'") && net.includes("onMsg.set('mini.no'"));
});
