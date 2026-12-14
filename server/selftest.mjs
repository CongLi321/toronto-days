// 服务器自测：模拟两个玩家走一遍 加好友 → 私聊 → 红包 → 动态 → 同街位置同步 → 喊话。
// 运行：npm run server:test（它会自己起一个临时服务器）。也可以对着已启动的服务器直接跑：node server/selftest.mjs
import WebSocket from 'ws';
import { randomBytes } from 'node:crypto';

const URL = process.env.WS_URL || 'ws://localhost:3001';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`); if (!ok) failed++; };

function client(name) {
  const ws = new WebSocket(URL); const c = { ws, name, got: [], me: null, secret: randomBytes(16).toString('hex') };
  c.send = (m) => ws.send(JSON.stringify(m));
  c.last = (t) => [...c.got].reverse().find((m) => m.t === t);
  c.all = (t) => c.got.filter((m) => m.t === t);
  ws.on('message', (d) => { const m = JSON.parse(d.toString()); c.got.push(m); if (m.t === 'welcome') c.me = m.me; });
  c.ready = new Promise((res) => ws.on('open', () => { c.send({ t: 'hello', secret: c.secret, name }); res(); }));
  return c;
}

const a = client('Dave'), b = client('Priya');
await Promise.all([a.ready, b.ready]); await wait(300);
check('两人登录并拿到枫信号', !!a.me && !!b.me && /^\d{8}$/.test(a.me.no), `${a.me?.no} / ${b.me?.no}`);
check('在线人数 ≥ 2', Math.max(a.last('welcome')?.online || 0, b.last('welcome')?.online || 0) >= 2);

a.send({ t: 'friend.find', q: b.me.no }); await wait(150);
check('按枫信号能搜到人', a.last('friend.found')?.list?.[0]?.id === b.me.id);
a.send({ t: 'dm', to: b.me.id, text: 'See you at the campus cafe?' }); await wait(150);
a.send({ t: 'friend.add', id: b.me.id }); await wait(120);
check('one-way text does not unlock a friend request', a.last('err')?.msg?.includes('Exchange a message') && !b.last('social')?.requests?.length);
b.send({ t: 'dm', to: a.me.id, text: 'Yes, see you there.' }); await wait(150);
check('two neighbours can exchange text before they are friends', a.last('dm')?.canAdd && b.last('dm')?.canAdd);
a.send({ t: 'friend.add', id: b.me.id, hi: '老乡，加个好友' }); await wait(150);
check('对方收到好友申请', b.last('social')?.requests?.[0]?.from?.id === a.me.id);
b.send({ t: 'friend.accept', id: a.me.id }); await wait(150);
check('通过后互为好友', a.last('social')?.friends?.some((f) => f.id === b.me.id) && b.last('social')?.friends?.some((f) => f.id === a.me.id));

a.send({ t: 'dm', to: b.me.id, text: '食咗饭未？' }); await wait(150);
check('私聊送达', b.last('dm')?.msg?.text === '食咗饭未？');
a.send({ t: 'dm', to: b.me.id, kind: 'redpacket', amount: 66, text: 'Pork knuckle rice is on me' }); await wait(150);
const rp = b.last('dm')?.msg;
check('红包送达', rp?.kind === 'redpacket' && rp.amount === 66);
b.send({ t: 'dm.claim', with: a.me.id, id: rp.id }); await wait(150);
check('红包只能领一次', b.last('dm.claimed')?.amount === 66);
b.send({ t: 'dm.claim', with: a.me.id, id: rp.id }); await wait(150);
check('重复领取被拒绝', b.last('err')?.msg?.includes('already been opened'));
a.send({ t: 'dm', to: b.me.id, kind: 'voice', data: 'data:audio/webm;base64,AAAA', secs: 3 }); await wait(150);
check('语音条送达', b.last('dm')?.msg?.kind === 'voice');
b.send({ t: 'dm.history', with: a.me.id }); await wait(150);
check('聊天记录可拉取', (b.last('dm.history')?.list?.length || 0) >= 4);

a.send({ t: 'feed.post', app: 'red', text: 'Picked up stock at Pacific Mall today, the boss says no problem', tag: 'Money' }); await wait(150);
const mine = a.last('feed')?.list?.[0];
check('小橙书发帖', mine?.text?.includes('Pacific Mall'));
b.send({ t: 'feed.like', id: mine.id }); await wait(100); b.send({ t: 'feed.comment', id: mine.id, text: '带带我' }); await wait(150);
check('点赞和评论', b.last('feed.one')?.post?.likes === 1 && b.last('feed.one')?.post?.comments?.length === 1);
a.send({ t: 'feed.post', app: 'red', text: '加我 vx 12345678901' }); await wait(150);
check('公开场合留联系方式被拦截', a.last('err')?.msg?.includes('Contact info'));

a.send({ t: 'state', scene: 'street:village', x: 1, z: 2, ry: 0, mv: 1 }); b.send({ t: 'state', scene: 'street:village', x: 5, z: 0, ry: 1, mv: 0 }); await wait(350);
check('同一条街能看到对方位置', a.last('peers')?.list?.[0]?.id === b.me.id && b.last('peers')?.list?.[0]?.x === 1);
// 动作表情：mv 3–5 原样同步给同街的人；超出范围的值被夹住
{
  const sceneOf = (c) => c.got.filter((m) => m.t === 'peers').length;
  const before = sceneOf(a);
  const stA = [...b.got].reverse().find((m) => m.t === 'peers');
  b.send({ t: 'state', scene: 'street:village', x: 1, z: 2, ry: 0, mv: 4 }); await wait(350);
  check('坐下的动作同步给同街的人', sceneOf(a) > before && a.last('peers')?.list?.find((p) => p.id === b.me.id)?.mv === 4, JSON.stringify({ had: !!stA }));
  b.send({ t: 'state', scene: 'street:village', x: 1, z: 2, ry: 0, mv: 99 }); await wait(350);
  check('乱填的动作编号被夹到合法范围', a.last('peers')?.list?.find((p) => p.id === b.me.id)?.mv === 5);
  b.send({ t: 'state', scene: 'street:village', x: 1, z: 2, ry: 0, mv: 0 }); await wait(200);
}
a.send({ t: 'say', text: '有冇人一齐食饭' }); await wait(150);
check('附近喊话', b.last('say')?.text === '有冇人一齐食饭');
a.send({ t: 'room', room: 'job', text: '自由村招实习生吗' }); await wait(150);
check('聊天室消息', b.last('room')?.msg?.room === 'job');
a.send({ t: 'rtc', to: b.me.id, data: { type: 'offer', sdp: 'x' } }); await wait(150);
check('语音信令转发', b.last('rtc')?.data?.type === 'offer' && b.last('rtc')?.from === a.me.id);
a.send({ t: 'call', to: b.me.id, op: 'ring' }); await wait(150);
check('语音来电', b.last('call')?.op === 'ring');
a.send({ t: 'group.create', name: '帕克代尔搞钱小分队', members: [b.me.id] }); await wait(200);
const g = b.last('social')?.groups?.[0];
check('建群并把好友拉进来', !!g && g.n === 2 && g.name === '帕克代尔搞钱小分队');
b.send({ t: 'group.send', id: g.id, text: '今晚夜市摆摊去唔去' }); await wait(150);
check('群消息送达', a.last('group.msg')?.msg?.text === '今晚夜市摆摊去唔去');
a.send({ t: 'group.history', id: g.id }); await wait(150);
check('群记录和成员', (a.last('group.history')?.list?.length || 0) >= 2 && a.last('group.history')?.members?.length === 2);
// Test accounts only. A refused message must never reach the other socket.
for (const draft of [{t:'dm',to:b.me.id,text:'fuck me'}, {t:'group.send',id:g.id,text:'发裸照给我'}, {t:'room',room:'world',text:'f.u.c.k me'}, {t:'say',text:'跟我做愛'}]) {
  const before = a.all('err').length, delivered = b.got.length;
  a.send(draft); await wait(100);
  check('moderation before delivery: '+draft.t,a.all('err').length > before && !b.got.slice(delivered).some(event => JSON.stringify(event).includes(draft.text)));
}
a.send({t:'group.moment',event:'event_016'}); await wait(120);
b.send({t:'group.moment',event:'event_016'}); await wait(120);
a.send({t:'group.moment',event:'event_016'}); await wait(120);
const moment = a.last('group.moment')?.group;
check('two players join the same walking group once',moment?.n===2 && moment.id===b.last('group.moment')?.group?.id);
if (moment) {
  a.send({t:'group.history',id:moment.id}); await wait(120);
  const meetPlan=a.last('group.history')?.list?.find(line=>line.plan)?.plan;
  check('group plan includes both walkers and the lakeshore destination',meetPlan?.in.length===2 && meetPlan.where==='bay');
  b.send({t:'group.leave',id:moment.id}); await wait(80);
  a.send({t:'group.leave',id:moment.id}); await wait(80);
}
b.send({ t: 'room.put', furn: [{ t: 'bed', x: -3, z: -2, r: 0 }, { t: 'sofa', x: 1, z: 2, r: 1 }], home: 'baishizhou' }); await wait(120);
a.send({ t: 'room.get', id: b.me.id }); await wait(150);
check('去好友家串门能看到布置', a.last('room.data')?.furn?.length === 2 && a.last('room.data')?.name === 'Priya');
const furnishedHome = Array.from({length:240}, (_, i) => ({t:'chair', x:(i % 15) - 7, z:Math.floor(i / 15) - 7.5, r:i % 4}));
b.send({t:'room.put', furn:furnishedHome, home:'bunk'}); await wait(120);
a.send({t:'room.get', id:b.me.id}); await wait(150);
check('visitors receive all 240 pieces including furniture on the expanded floor', JSON.stringify(a.last('room.data')?.furn) === JSON.stringify(furnishedHome));
a.send({ t: 'rank.put', worth: 8888, day: 3, job: 'Flyer Distributor' }); b.send({ t: 'rank.put', worth: 20000, day: 9, job: 'Programmer' }); await wait(150);
a.send({ t: 'rank.list' }); await wait(150);
const rk = a.last('rank');
check('身家榜按身家排序', rk?.list?.[0]?.worth >= rk?.list?.[1]?.worth && rk?.me >= 1);
a.send({ t: 'game.invite', to: b.me.id }); await wait(150);
const gm = b.last('game.state')?.game;
check('约好友下五子棋', !!gm && gm.turn === 1 && gm.board.length === 225);
b.send({ t: 'game.move', id: gm.id, i: 0 }); await wait(100);
check('没轮到的人不能落子', b.last('err')?.msg?.includes('not your turn'));
for (let n = 0; n < 4; n++) { a.send({ t: 'game.move', id: gm.id, i: 7 * 15 + 3 + n }); await wait(60); b.send({ t: 'game.move', id: gm.id, i: 9 * 15 + 3 + n }); await wait(60); }
a.send({ t: 'game.move', id: gm.id, i: 7 * 15 + 7 }); await wait(150);
check('五连判赢', a.last('game.state')?.game?.winner === 1);
a.send({ t: 'game.move', id: gm.id, i: 1 }); await wait(100);
check('结束后不能再落子', a.last('game.state')?.game?.board?.[1] === 0);

// Phone mini-game rooms (invite link): two seats, moves relayed only to the two members, bad input dropped
{
  const code = 'TEST' + (2 + Math.floor(Math.random() * 8)) + (2 + Math.floor(Math.random() * 8)), st = (c) => [...c.all('mini.state')].reverse().find((x) => x.code === code);
  const third = client('Third Wheel'); await third.ready; await wait(250);
  a.send({ t: 'mini.join', code, game: 'ttt' }); await wait(120);
  check('mini: opening a room seats the host alone', st(a)?.seat === 1 && st(a)?.names?.[1] === '' && st(a)?.moves?.length === 0);
  a.send({ t: 'mini.move', code, round: 0, i: 4 }); await wait(100);
  check('mini: no moves until the second seat is taken', st(a)?.moves?.length === 0);
  b.send({ t: 'mini.join', code, game: 'c4' }); await wait(120);
  check('mini: the guest gets seat 2 and the room keeps the host\'s game', st(b)?.seat === 2 && st(b)?.game === 'ttt' && st(a)?.names?.[1] === 'Priya');
  third.send({ t: 'mini.join', code, game: 'ttt' }); await wait(120);
  check('mini: a third player is told the room is full and gets no state', third.last('mini.no')?.why === 'full' && !st(third));
  a.send({ t: 'mini.move', code, round: 0, i: 4 }); await wait(100);
  check('mini: a move reaches both members, tagged with the seat', JSON.stringify(st(b)?.moves) === '[[1,4]]' && JSON.stringify(st(a)?.moves) === '[[1,4]]');
  const before = third.got.length;
  for (const bad of [{ i: -1 }, { i: 42 }, { i: 1.5 }, { i: '3' }, { i: [3] }, { i: 3, round: 7 }, { i: 3, code: 'nope' }, { i: 3, code: ['x'] }, { i: 3, code: '__proto__' }]) b.send({ t: 'mini.move', code, round: 0, ...bad });
  third.send({ t: 'mini.move', code, round: 0, i: 0 }); third.send({ t: 'mini.again', code, round: 0 }); third.send({ t: 'mini.leave', code });
  third.send({ t: 'mini.join', code: 'bad code', game: 'ttt' }); third.send({ t: 'mini.join', code: 'ABCDEF', game: 'chess' }); await wait(200);
  check('mini: bad moves and outsiders change nothing', JSON.stringify(st(a)?.moves) === '[[1,4]]' && !third.got.slice(before).some((x) => x.t === 'mini.state') && third.all('mini.no').filter((x) => x.why === 'bad').length === 2);
  b.send({ t: 'mini.again', code, round: 0 }); b.send({ t: 'mini.again', code, round: 0 }); await wait(150);
  check('mini: a rematch clears the moves and two taps start one round', st(a)?.round === 1 && st(a)?.moves?.length === 0);
  a.send({ t: 'mini.leave', code }); await wait(120);
  check('mini: leaving frees the seat for the other member to see', st(b)?.names?.[0] === '' && st(b)?.names?.[1] === 'Priya');
  third.send({ t: 'mini.join', code, game: 'ttt' }); await wait(120);
  check('mini: the freed seat can be taken', st(third)?.seat === 1);
  b.send({ t: 'mini.leave', code }); third.send({ t: 'mini.leave', code }); await wait(100);
  try { third.ws.close(); } catch { /* already closed */ }
}
a.send({ t: 'save.put', data: JSON.stringify({ created: true, money: 4321 }), mins: 9999 }); await wait(120);
a.send({ t: 'save.get' }); await wait(150);
check('云存档存取', JSON.parse(a.last('save.data')?.data || '{}').money === 4321);
{
  const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(600, 7)]).toString('base64');
  a.send({ t: 'feed.post', app: 'red', text: '自测：带图的动态', tag: 'Weekend', img: jpg }); await wait(200);
  a.send({ t: 'feed.list', app: 'red' }); await wait(200);
  const withImg = (a.last('feed')?.list || []).find((p) => p.text === '自测：带图的动态');
  check('带图动态能发', !!withImg?.img);
  const port = process.env.PORT || 3001;
  const r = withImg ? await fetch(`http://localhost:${port}/img/${withImg.img}.jpg`) : null;
  check('图片能通过 HTTP 取回', r?.status === 200 && r.headers.get('content-type') === 'image/jpeg');
  const r3 = withImg ? await fetch(`http://localhost:${port}/ws/img/${withImg.img}.jpg`) : null;
  check('挂在路径前缀下（/ws/img/…）也取得到图片', r3?.status === 200);
  const shareRequest = '27651512-bba9-478f-ad7f-59ad59ad59ad';
  // The preview shares a posting quota with the feed. Use the other player so the profile fixtures can publish both posts.
  b.send({ t:'share.preview', request:shareRequest, caption:'First Cast', link:'https://app.hoodhi.com/?visit=pinelake&ref=sample', img:jpg }); await wait(250);
  const share = b.last('share.preview.result');
  check('sharing publishes the selected card with a distinct image id', share?.request === shareRequest && /^[A-Za-z0-9_-]{12}$/.test(share.id) && share.id !== withImg.img);
  if (share?.id) {
    const metadata = await (await fetch(`http://localhost:${port}/ws/img/${share.id}.jpg?card=1`)).json();
    check('the public preview retains the achievement, destination and referral', metadata.caption === 'First Cast' && metadata.game === 'https://app.torontodays.com/?visit=pinelake&ref=sample');
  }
  const r4 = await fetch(`http://localhost:${port}/img/..%2f..%2fdb.json`); const r5 = await fetch(`http://localhost:${port}/a/b/c/img/${withImg?.img}.jpg`);
  check('图片地址不能被用来读别的文件', (await r4.text()).includes('"ok"') && !(r5.headers.get('content-type') || '').includes('image'));
  a.send({ t: 'feed.post', app: 'red', text: '自测：假图片', img: 'data:image/jpeg;base64,' + Buffer.from('<script>alert(1)</script>'.repeat(20)).toString('base64') }); await wait(200);
  check('不是 JPEG 的图片被拒绝', a.last('err')?.msg?.includes('image'));
  if (withImg) { a.send({ t: 'feed.delete', id: withImg.id }); await wait(200); const r2 = await fetch(`http://localhost:${port}/img/${withImg.img}.jpg`); check('删帖后图片也删掉', r2.status === 404); }
}
{
  a.send({ t: 'dm', to: b.me.id, text: '这条发错了' }); await wait(150);
  const sent = a.last('dm')?.msg;
  a.send({ t: 'dm.recall', with: b.me.id, id: sent.id }); await wait(150);
  check('两分钟内能撤回，对方也看到撤回', a.last('dm.update')?.recalled === true && b.last('dm.update')?.id === sent.id && b.last('dm.update')?.text?.includes('unsent a message'));
  b.send({ t: 'dm.recall', with: a.me.id, id: sent.id }); await wait(100);
  a.send({ t: 'dm.history', with: b.me.id }); await wait(150);
  check('撤回后历史里只剩提示', a.last('dm.history')?.list?.find((x) => x.id === sent.id)?.kind === 'sys');
  a.send({ t: 'dm', to: b.me.id, kind: 'gift', item: 'tea' }); await wait(150);
  const gift = b.last('dm')?.msg;
  b.send({ t: 'dm.claim', with: a.me.id, id: gift.id }); await wait(150);
  check('礼物能送能收', gift?.kind === 'gift' && b.last('dm.claimed')?.gift === 'tea');
  b.send({ t: 'dm.claim', with: a.me.id, id: gift.id }); await wait(120);
  check('礼物只能收一次', b.last('err')?.msg?.includes('already been accepted'));
  check('聊天和送礼会涨亲密度', (a.last('close')?.v || 0) >= 9 && a.last('close')?.id === b.me.id);
  a.send({ t: 'dm', to: b.me.id, kind: 'gift', item: 'yacht' }); await wait(120);
  check('不存在的礼物送不了', a.last('err')?.msg?.includes('No such gift'));
}
a.send({ t: 'save.clear' }); await wait(120); a.send({ t: 'save.get' }); await wait(150);
check('重新开始会清掉云存档', a.all('save.data').length === 1);
{
  a.send({ t: 'group.plan', id: g.id, what: 'food', where: 'dongmen', mins: 10 }); await wait(200);
  const pm = b.all('group.msg').map((x) => x.msg).reverse().find((x) => x.plan);
  check('群里约局：群友收到卡片，发起人自动报名', pm?.plan?.what === 'food' && pm.plan.in.length === 1 && pm.plan.at > Date.now());
  b.send({ t: 'group.join', id: g.id, msg: pm.id }); await wait(200);
  check('点“我去”后所有人看到名单更新', a.last('group.plan')?.in?.length === 2 && a.last('group.plan')?.in?.some((x) => x.id === b.me.id));
  b.send({ t: 'group.join', id: g.id, msg: pm.id }); await wait(200);
  check('再点一次是“不去了”', a.last('group.plan')?.in?.length === 1);
  a.send({ t: 'group.plan', id: g.id, what: 'DROP TABLE', where: 'x', mins: 10 }); await wait(120);
  check('乱填的约局被拒绝', a.last('err')?.msg?.includes('Invalid hangout details'));
}
{
  {
    a.send({ t: 'game.invite', to: b.me.id, kind: 'reversi' }); await wait(200);
    const rg = b.all('game.state').map((x) => x.game).reverse().find((x) => x.kind === 'reversi');
    check('黑白棋：开局中间四个子，黑先走', rg && rg.board.length === 64 && rg.board.filter(Boolean).length === 4 && rg.turn === 1);
    a.send({ t: 'game.move', id: rg.id, i: 0 }); await wait(150);
    check('黑白棋：翻不了子的地方不能下', a.last('err')?.msg?.includes('flank'));
    b.send({ t: 'game.move', id: rg.id, i: 20 }); await wait(150);
    check('黑白棋：没轮到的人不能走', b.last('err')?.msg?.includes('It\'s not your turn yet'));
    a.send({ t: 'game.move', id: rg.id, i: 19 }); await wait(200);
    const r2 = b.all('game.state').map((x) => x.game).reverse().find((x) => x.id === rg.id);
    check('黑白棋：落子后翻面，轮到对方', r2.board[19] === 1 && r2.board[27] === 1 && r2.turn === 2 && r2.last === 19);
    b.send({ t: 'game.resign', id: rg.id }); await wait(150);
  }
  a.send({ t: 'game.invite', to: b.me.id, kind: 'xiangqi' }); await wait(200);
  const xg = b.all('game.state').map((x) => x.game).reverse().find((x) => x.kind === 'xiangqi');
  check('约好友下象棋：棋盘 90 格，红方先走', xg?.xq?.length === 90 && xg.turn === 1 && xg.xq[9 * 9 + 4] === 'K');
  a.send({ t: 'game.move', id: xg.id, from: 9 * 9 + 0, to: 5 * 9 + 0 }); await wait(150);
  check('车不能隔着子走', a.last('err')?.msg?.includes('That move isn\'t allowed'));
  a.send({ t: 'game.move', id: xg.id, from: 7 * 9 + 1, to: 7 * 9 + 4 }); await wait(150);
  const after = b.all('game.state').map((x) => x.game).reverse().find((x) => x.id === xg.id);
  check('炮二平五：对方看到棋子移动，轮到黑方', after?.xq?.[7 * 9 + 4] === 'C' && after.xq[7 * 9 + 1] === '' && after.turn === 2);
  a.send({ t: 'game.move', id: xg.id, from: 9 * 9 + 1, to: 7 * 9 + 2 }); await wait(120);
  check('象棋里没轮到的人不能走', a.last('err')?.msg?.includes('not your turn'));
  b.send({ t: 'game.resign', id: xg.id }); await wait(150);
  check('象棋认输：对方获胜', a.all('game.state').map((x) => x.game).reverse().find((x) => x.id === xg.id)?.winner === 1);
}
{
  a.send({ t: 'room.put', furn: [{ t: 'bed', x: 0, z: 0, r: 0 }], home: 'baishizhou' }); await wait(120);
  a.send({ t: 'party.start', tier: 2 }); await wait(200);
  check('开派对：在线好友收到通知', b.last('party')?.id === a.me.id && b.last('party')?.tier === 2);
  a.send({ t: 'party.start', tier: 1 }); await wait(120);
  check('派对没散不能再开一场', a.last('err')?.msg?.includes('still going'));
  b.send({ t: 'party.list' }); await wait(120);
  check('好友能查到正在开的派对', b.last('party.list')?.list?.some((p) => p.id === a.me.id));
  b.send({ t: 'room.get', id: a.me.id }); await wait(200);
  check('第一次到场算参加派对，房主收到通知', b.last('room.data')?.party === 2 && a.last('party.guest')?.who?.id === b.me.id && a.last('party.guest')?.n === 1);
  b.send({ t: 'room.get', id: a.me.id }); await wait(200);
  check('同一场派对再来一次不重复算', b.last('room.data')?.party === 0 && a.all('party.guest').length === 1);
}
{
  // 畸形消息轰炸：每种消息类型都发一批乱七八糟的参数，服务器不能崩，之后还要能正常应答
  const { readFileSync } = await import('node:fs'); const { fileURLToPath } = await import('node:url');
  const src = readFileSync(fileURLToPath(new globalThis.URL('./index.mjs', import.meta.url)), 'utf8');
  const types = [...new Set([...src.matchAll(/^  (?:'([a-z.]+)'|([a-z]+))\(ws/gm)].map((m) => m[1] || m[2]))];
  const junk = [null, undefined, 0, -1, 1e308, NaN, '', 'x'.repeat(5000), '<script>alert(1)</script>', [], [[]], {}, { id: {} }, true, '__proto__', 'constructor', '../../etc/passwd', a.me.id, b.me.id];
  const fields = ['id', 'to', 'with', 'text', 'kind', 'data', 'amount', 'item', 'msg', 'uid', 'name', 'members', 'i', 'from', 'room', 'app', 'tag', 'img', 'q', 'op', 'scene', 'x', 'z', 'what', 'where', 'mins', 'tier', 'furn', 'look', 'bio', 'worth', 'reason', 'at', 'show', 'hide', 'ask', 'origin', 'how'];
  let sent = 0, seed = 99; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  // 邮箱账号和存档版本号的字段另用一串随机数：上面那一串不变，以前每条消息带什么垃圾也就不变
  const fields2 = ['email', 'code', 'why', 'ticket', 'secret', 'base', 'force']; let seed2 = 7; const rnd2 = () => (seed2 = (seed2 * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  // 每个连接有频率限制，超出的消息到不了处理函数，所以分三个连接发，尽量都打到
  for (const who of ['乱发的人甲', '乱发的人乙', '乱发的人丙']) {
  const c = client(who); await c.ready; await wait(300);
  for (const type of types) for (let n = 0; n < 4; n++) {
    if (type === 'report') continue; // 举报有单独的测试；这里乱发的话会把主测试账号禁言掉
    const m = { t: type }; for (const f of fields) if (rnd() < 0.35) m[f] = junk[Math.floor(rnd() * junk.length)];
    for (const f of fields2) if (rnd2() < 0.35) m[f] = junk[Math.floor(rnd2() * junk.length)];
    try { c.ws.send(JSON.stringify(m)); sent++; } catch { /* 连接被限流关掉也算正常 */ }
    if (sent % 40 === 0) await wait(80);
  }
  for (const raw of ['not json', '[]', 'null', '{"t":123}', '{"t":"__proto__"}', '{"t":"constructor"}', '{"t":"toString"}', JSON.stringify({ t: 'dm', to: a.me.id, text: { toString: 1 } })]) { try { c.ws.send(raw); } catch { /* 同上 */ } }
  await wait(400); try { c.ws.close(); } catch { /* 已断开 */ }
  }
  a.send({ t: 'who' }); await wait(300);
  check(`畸形消息轰炸（${types.length} 种类型、${sent} 条）后服务器还活着`, a.all('who').length > 0 && a.ws.readyState === 1);
  a.send({ t: 'dm', to: b.me.id, text: '轰炸之后还能聊天' }); await wait(200);
  check('轰炸之后正常功能不受影响', b.last('dm')?.msg?.text === '轰炸之后还能聊天');
  // 服务器上的对象原型如果被污染（比如多出一个 reqIn / friends），新玩家一进来就会“自带”好友申请或好友
  const fresh = client('轰炸后才来的人'); await fresh.ready; await wait(400);
  const soc = fresh.last('social');
  check('轰炸后新玩家是一张白纸（服务器的对象原型没被污染）', !!soc && soc.friends.length === 0 && soc.requests.length === 0 && soc.blocked.length === 0 && soc.groups.length === 0 && soc.convos.length === 0);
  try { fresh.ws.close(); } catch { /* 已断开 */ }
}
{
  a.send({ t: 'rank.put', worth: 12345, day: 9, job: 'Bubble Tea Clerk' }); await wait(100);
  a.send({ t: 'feed.post', app: 'moments', text: '只给好友看的一条' }); await wait(150); a.send({ t: 'feed.post', app: 'red', text: '公开的一条', tag: 'Weekend' }); await wait(150);
  b.send({ t: 'profile.get', id: a.me.id }); await wait(200);
  const pf = b.last('profile');
  check('好友看主页：资料、身家、亲密度、朋友圈和公开动态都看得到', pf?.who?.id === a.me.id && pf.friend === true && pf.rank?.worth === 12345 && pf.rank.job === 'Bubble Tea Clerk' && pf.close > 0 && pf.posts.some((p) => p.text === '只给好友看的一条') && pf.posts.some((p) => p.text === '公开的一条'));
  const s = client('路过的陌生人'); await s.ready; await wait(300);
  s.send({ t: 'profile.get', id: a.me.id }); await wait(200);
  const sp = s.last('profile');
  check('陌生人看主页：只看得到公开动态，看不到朋友圈', sp?.friend === false && sp.posts.some((p) => p.text === '公开的一条') && !sp.posts.some((p) => p.text === '只给好友看的一条'));
  a.send({ t: 'block', id: s.me.id }); await wait(150); s.send({ t: 'profile.get', id: a.me.id }); await wait(200);
  check('被拉黑的人看不了主页', s.last('err')?.msg?.includes('Can\'t view') && s.all('profile').length === 1);
  s.send({ t: 'profile.get', id: 'no-such-user' }); await wait(120);
  check('不存在的人没有主页', s.last('err')?.msg?.includes('Person not found'));
  try { s.ws.close(); } catch { /* 已断开 */ }
}
{
  const n0 = b.all('dm').length;
  a.send({ t: 'dm', to: b.me.id, kind: 'voice', data: '<html>not audio</html>', secs: 3 }); await wait(120);
  a.send({ t: 'dm', to: b.me.id, kind: 'voice', data: 'data:audio/webm;base64,' + 'A'.repeat(200000), secs: 20 }); await wait(150);
  check('不是音频、或者太大的语音条被拒绝', b.all('dm').length === n0 && a.last('err')?.msg?.includes('Voice message'));
}
{
  // 自动禁言：三个不同的人举报同一个人
  const v = client('被举报的人'), r1 = client('举报人甲'), r2 = client('举报人乙'), r3 = client('举报人丙');
  await Promise.all([v.ready, r1.ready, r2.ready, r3.ready]); await wait(400);
  r1.send({ t: 'report', id: v.me.id, reason: '骚扰' }); r1.send({ t: 'report', id: v.me.id, reason: '同一个人再举报一次' }); r2.send({ t: 'report', id: v.me.id, reason: '骚扰' }); await wait(250);
  v.send({ t: 'room', room: 'world', text: '两个人举报，我还能说话' }); await wait(200);
  check('两个人举报（其中一人举报两次）还不会禁言', !v.all('err').some((e) => e.msg.includes('muted')));
  r3.send({ t: 'report', id: v.me.id, reason: '骚扰' }); await wait(300);
  check('第三个人举报后自动禁言 2 小时，并通知本人', v.last('err')?.msg?.includes('muted for 2 hours'));
  const n0 = r1.all('room').length; v.send({ t: 'room', room: 'world', text: '禁言了还想说话' }); v.send({ t: 'feed.post', app: 'red', text: '禁言了还想发动态' }); await wait(250);
  check('禁言期间发言、发动态都被拦，别人看不到', v.last('err')?.msg?.includes('You\'re muted') && r1.all('room').length === n0);
  v.send({ t: 'who' }); await wait(150); check('禁言不影响不说话的功能', v.all('who').length > 0);

  // 管理通道
  const adminCall = (msg, token = 'selftest-admin-token') => new Promise((res) => {
    const w = new WebSocket(URL); const timer = setTimeout(() => { try { w.close(); } catch { /* 已断开 */ } res(null); }, 1200);
    w.on('open', () => w.send(JSON.stringify({ t: 'admin', token, ...msg })));
    w.on('message', (d) => { const r = JSON.parse(d.toString()); if (r.t === 'admin') { clearTimeout(timer); w.close(); res(r); } });
    w.on('error', () => { clearTimeout(timer); res(null); });
  });
  check('口令不对：管理通道不理', (await adminCall({ op: 'stats' }, 'wrong-token')) === null && (await adminCall({ op: 'stats' }, '')) === null);
  const st = await adminCall({ op: 'stats' });
  check('管理：看总体数字', st?.ok === true && st.users > 3 && st.muted >= 1);
  const rp = await adminCall({ op: 'reports', n: 10 });
  check('管理：看举报列表（谁举报了谁、什么原因）', rp?.list?.length >= 3 && rp.list.some((x) => x.target === v.me.id && x.targetName === '被举报的人' && x.reason === '骚扰'));
  const info = await adminCall({ op: 'user', user: v.me.no });
  check('管理：按枫信号查玩家', info?.user?.id === v.me.id && info.user.mutedUntil > Date.now() && info.reportsAgainst >= 3);
  await adminCall({ op: 'unmute', user: v.me.id }); v.send({ t: 'room', room: 'world', text: '解除禁言后能说话了' }); await wait(250);
  check('管理：解除禁言后恢复发言', r1.last('room')?.msg?.text === '解除禁言后能说话了');
  await adminCall({ op: 'mute', user: v.me.id, hours: 5 }); await wait(150);
  check('管理：手动禁言', v.last('err')?.msg?.includes('muted for 5 hours'));
  v.send({ t: 'feed.post', app: 'red', text: '这条等下要被管理员删掉' }); await wait(100); await adminCall({ op: 'unmute', user: v.me.id });
  v.send({ t: 'feed.post', app: 'red', text: '这条等下要被管理员删掉' }); await wait(200); v.send({ t: 'feed.list', app: 'red' }); await wait(200);
  const bad = (v.last('feed')?.list || []).find((p) => p.text === '这条等下要被管理员删掉');
  const del = bad ? await adminCall({ op: 'delpost', post: bad.id }) : null; v.send({ t: 'feed.list', app: 'red' }); await wait(200);
  check('管理：删动态', del?.ok === true && !(v.last('feed')?.list || []).some((p) => p.id === bad?.id));
  let closed = false; v.ws.on('close', () => { closed = true; });
  const bn = await adminCall({ op: 'ban', user: v.me.id }); await wait(300);
  check('管理：封号会立刻踢下线', bn?.user?.banned === true && closed);
  const v2 = new WebSocket(URL); const got = []; v2.on('message', (d) => got.push(JSON.parse(d.toString())));
  await new Promise((res) => v2.on('open', res)); v2.send(JSON.stringify({ t: 'hello', id: v.me.id, secret: v.secret })); await wait(400);
  check('被封的账号登录不了', !got.some((m) => m.t === 'welcome') && got.some((m) => m.t === 'err' && m.msg.includes('suspended')));
  await adminCall({ op: 'unban', user: v.me.id });
  const v3 = new WebSocket(URL); const got3 = []; v3.on('message', (d) => got3.push(JSON.parse(d.toString())));
  await new Promise((res) => v3.on('open', res)); v3.send(JSON.stringify({ t: 'hello', id: v.me.id, secret: v.secret })); await wait(400);
  check('解封后能正常登录', got3.some((m) => m.t === 'welcome'));
  check('管理：查不存在的玩家、不存在的操作都有明确的失败', (await adminCall({ op: 'ban', user: 'nobody' }))?.ok === false && (await adminCall({ op: 'nuke' }))?.ok === false);
  for (const w of [r1, r2, r3]) { try { w.ws.close(); } catch { /* 已断开 */ } } try { v2.close(); v3.close(); } catch { /* 已断开 */ }
}
{
  const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(800, 9)]).toString('base64');
  const port = process.env.PORT || 3001;
  a.send({ t: 'dm', to: b.me.id, kind: 'photo', img: jpg }); await wait(250);
  const ph = b.last('dm')?.msg;
  const got = ph?.img ? await fetch(`http://localhost:${port}/img/${ph.img}.jpg`) : null;
  check('私聊发照片：对方收到，图片取得回来', ph?.kind === 'photo' && got?.status === 200);
  a.send({ t: 'dm', to: b.me.id, kind: 'photo', img: 'data:image/png;base64,AAAA' }); await wait(150);
  check('不是 JPEG 的照片发不出去', a.last('err')?.msg?.includes('image'));
  a.send({ t: 'dm.recall', with: b.me.id, id: ph.id }); await wait(250);
  const gone = await fetch(`http://localhost:${port}/img/${ph.img}.jpg`);
  check('撤回照片后图片文件也删掉', b.last('dm.update')?.recalled === true && gone.status === 404);
}
{
  // 订场地：等上一场派对散了才能再开，这里直接看字段——用第三个身份开一场场地聚会
  const before = b.all ? 0 : 0;
  b.send({ t: 'party.start', tier: 5 }); await wait(250);
  const mine = b.last('party');
  if (mine?.mine && mine.tier === 5) {
    a.send({ t: 'room.get', id: b.me.id }); await wait(250);
    check('订场地办聚会：客人拿到的房间数据带场地', a.last('room.data')?.venue === 5 && a.last('room.data')?.party === 5);
  } else check('订场地办聚会：这位已经有一场没散的派对（场地字段没测到）', b.last('err')?.msg?.includes('party') || b.last('err')?.msg?.includes('room'));
  b.send({ t: 'party.start', tier: 99 }); await wait(150);
  check('乱传的派对档位不会开出第二场', b.last('err')?.msg?.includes('party') || b.last('err')?.msg?.includes('room'));
}
a.send({ t: 'vroom.join', id: 'night' }); await wait(120); b.send({ t: 'vroom.join', id: 'night' }); await wait(200);
check('语音房：两人进同一间，互相看得到', a.last('vroom')?.members?.length === 2 && b.last('vroom')?.id === 'night');
b.send({ t: 'vroom.list' }); await wait(120);
check('语音房列表有人数', b.last('vroom.list')?.list?.find((r) => r.id === 'night')?.n === 2);
b.send({ t: 'vroom.leave' }); await wait(200);
{
  // 独立审查提出的几条
  const nErr = a.all('err').length;
  a.send({ t: 'friend.remove', id: [b.me.id] }); await wait(150);
  check('指向别人的字段不是字符串：直接拒绝，不会弄出单边好友', a.all('err').length === nErr + 1 && a.last('err').msg.includes('Invalid parameters') && (a.last('social')?.friends || []).some((f) => f.id === b.me.id));
  const nCall = b.all('call').length;
  a.send({ t: 'call', to: b.me.id, op: 'x'.repeat(5000) }); a.send({ t: 'call', to: b.me.id, op: 'weird' }); await wait(150);
  check('电话信令：不认识的类型不转发', b.all('call').length === nCall);
  a.send({ t: 'call', to: b.me.id, op: 'busy' }); await wait(150);
  check('电话信令：好友之间认识的类型照常转发', b.all('call').length === nCall + 1 && b.last('call').op === 'busy');
  const stranger = client('没加好友的人'); await stranger.ready; await wait(300);
  stranger.send({ t: 'call', to: b.me.id, op: 'decline' }); stranger.send({ t: 'call', to: b.me.id, op: 'end' }); await wait(150);
  check('电话信令：不是好友发不过来（以前只有“响铃”查好友）', b.all('call').length === nCall + 1);
  a.send({ t: 'room.put', furn: [null, 5, 'x', { t: 'bed', x: 9999, z: -9999, r: 7 }, { t: '<img>', x: 1, z: 1 }], home: '../etc', wall: 'cream', floor: 'wood' }); await wait(150);
  b.send({ t: 'room.get', id: a.me.id }); await wait(200);
  const rd = b.last('room.data');
  check('上传房间：乱七八糟的家具条目被丢掉，坐标被夹住，住处名不合规就清空', rd && rd.furn.length === 1 && rd.furn[0].t === 'bed' && rd.furn[0].x === 20 && rd.furn[0].z === -20 && rd.home === '');
  const told = a.all('ok').filter((m) => m.msg?.includes('串门')).length;
  for (let i = 0; i < 4; i++) b.send({ t: 'room.get', id: a.me.id }); await wait(250);
  check('串门：一分钟内只通知房主一次', a.all('ok').filter((m) => m.msg?.includes('串门')).length === told);
  a.send({ t: 'state', scene: '<b>hack</b>', x: 0, z: 0 }); await wait(120); a.send({ t: 'scene.counts' }); await wait(150);
  check('场景名只认规定的格式', !Object.keys(a.last('scene.counts')?.counts || {}).some((k) => k.includes('<')));
  a.send({ t: 'room.put', furn: [{ t: 'bed', x: 1, z: 1, r: 0 }], home: 'baishizhou', wall: 'cream', floor: 'wood' }); await wait(100);
  // 约棋：同一种棋 20 秒内对同一个人只能约一次
  const g0 = b.all('game.state').length;
  a.send({ t: 'game.invite', to: b.me.id }); await wait(150); a.send({ t: 'game.invite', to: b.me.id }); await wait(150);
  check('约棋：同一种棋刚约过不能马上再约', a.last('err')?.msg?.includes('You just started one of these') && b.all('game.state').length <= g0 + 1);
  // 第二轮审查
  // 语音信令：陌生人、不在同一条街、不在同一个语音房 → 不转；同一条街 → 转；太大的 → 不转
  const r0 = b.all('rtc').length;
  stranger.send({ t: 'state', scene: 'map', x: 0, z: 0 }); await wait(120);
  stranger.send({ t: 'rtc', to: b.me.id, data: { k: 'offer' } }); await wait(150);
  check('语音信令：没有关系的陌生人发不过来', b.all('rtc').length === r0);
  b.send({ t: 'state', scene: 'street:hqb', x: 0, z: 0 }); stranger.send({ t: 'state', scene: 'street:hqb', x: 1, z: 1, voice: true }); await wait(250);
  check('街头语音：开着语音的人，同街的人看得到这个标记（以前这一句写进了注释里，一直是关的）', b.last('peers')?.list?.find((p) => p.id === stranger.me.id)?.v === 1);
  stranger.send({ t: 'rtc', to: b.me.id, data: { k: 'offer' } }); await wait(150);
  check('语音信令：同一条街上的人可以互相发', b.all('rtc').length === r0 + 1);
  stranger.send({ t: 'rtc', to: b.me.id, data: { k: 'x'.repeat(30000) } }); await wait(150);
  check('语音信令：太大的内容不转', b.all('rtc').length === r0 + 1);
  // 好友申请和拉黑
  const c2 = client('先申请再拉黑'); await c2.ready; await wait(300);
  c2.send({ t: 'dm', to: a.me.id, text: 'Hello there' }); a.send({ t: 'dm', to: c2.me.id, text: 'Hi back' }); await wait(150);
  c2.send({ t: 'friend.add', id: a.me.id, hi: '加个好友' }); await wait(150); c2.send({ t: 'block', id: a.me.id }); await wait(150);
  a.send({ t: 'friend.accept', id: c2.me.id }); await wait(200);
  check('好友申请：对方申请完又把我拉黑，这条申请就作废了', !(a.last('social')?.friends || []).some((f) => f.id === c2.me.id) && !(a.last('social')?.requests || []).some((q) => q.from?.id === c2.me.id));
  // 举报
  const rep0 = a.all('err').length;
  a.send({ t: 'report', id: 'nobody-here', reason: '乱举报' }); await wait(150);
  check('举报：对象不存在会被拒绝', a.all('err').length === rep0 + 1);
  // 动态：看不到的帖子不能点赞、评论
  c2.send({ t: 'feed.post', app: 'moments', text: '只给好友看的一条' }); await wait(250);
  const pid = c2.last('feed')?.list?.find((p) => p.text === '只给好友看的一条')?.id; const one0 = a.all('feed.one').length;
  a.send({ t: 'feed.like', id: pid }); a.send({ t: 'feed.comment', id: pid, text: '我不是你好友' }); await wait(200);
  check('动态：不是好友（还被拉黑）的人拿到帖子编号也点不了赞、评不了论', !!pid && a.all('feed.one').length === one0);
  // 排行榜上的职业要过审
  c2.send({ t: 'rank.put', worth: 5, day: 2, job: 'add me on WeChat abc12345' }); await wait(100); c2.send({ t: 'rank.list' }); await wait(200);
  check('排行榜：职业一栏带联系方式的会被清空', (c2.last('rank')?.list || []).every((x) => !String(x.job || '').includes('abc12345')));
  // 换钥匙：旧钥匙登不上，新钥匙登得上
  const oldSecret = c2.secret, newSecret = 'n'.repeat(32);
  c2.send({ t: 'secret.rotate', secret: 'short' }); await wait(120); const badRotate = !c2.last('secret.ok');
  c2.send({ t: 'secret.rotate', secret: newSecret }); await wait(200);
  const tryLogin = (secret) => new Promise((res) => { const w = new WebSocket(URL); let ok = false; w.on('open', () => w.send(JSON.stringify({ t: 'hello', id: c2.me.id, secret }))); w.on('message', (d) => { if (JSON.parse(d.toString()).t === 'welcome') ok = true; }); setTimeout(() => { try { w.close(); } catch { /* 忽略 */ } res(ok); }, 500); });
  const oldOk = await tryLogin(oldSecret), newOk = await tryLogin(newSecret);
  check('换钥匙：太短的不收；换完以后旧钥匙（旧迁移码）登不上，新钥匙登得上', badRotate && !!c2.last('secret.ok') && !oldOk && newOk, JSON.stringify({ badRotate, oldOk, newOk }));
  c2.ws.close();
  stranger.ws.close(); await wait(100);
}

{
  // Two connected players at the sign see only each other. A private room vanishes.
  for (const c of [a,b]) c.send({t:'state',scene:'street:dengpic',at:'p.dengpic.sp_dengpic.0'});
  await wait(200);
  a.send({t:'square.list'}); b.send({t:'square.list'}); await wait(200);
  check('Square lists the other player once in each direction', [a,b].every(c=>c.last('square.list')?.spots?.sp_dengpic===1));
  b.send({t:'state',scene:'room'}); await wait(150);
  a.send({t:'square.list'}); await wait(150);
  check('Home visits are absent from Square', JSON.stringify(a.last('square.list')?.spots)==='{}');
  // 各场景人数
  a.send({ t: 'state', scene: 'street:hqb', x: 0, z: 0 }); b.send({ t: 'state', scene: 'street:hqb', x: 1, z: 1 }); await wait(200);
  a.send({ t: 'scene.counts' }); await wait(150);
  const sc = a.last('scene.counts')?.counts || {};
  check('各场景人数：同一条街上的两个人都算上', sc['street:hqb'] === 2, JSON.stringify(sc));
  b.send({ t: 'state', scene: 'room', x: 0, z: 0 }); await wait(150); a.send({ t: 'scene.counts' }); await wait(150);
  const sc2 = a.last('scene.counts')?.counts || {};
  check('各场景人数：走了一个就少一个', sc2['street:hqb'] === 1 && sc2.room === 1, JSON.stringify(sc2));
  a.send({ t: 'state', scene: 'map', x: 0, z: 0 }); b.send({ t: 'state', scene: 'map', x: 0, z: 0 }); await wait(150);
}

{
  // ── 2026-11-27 加的四段：每栋楼几人在线（门牌）→ 家当 → 出身签和名字 → 分享的次数 ──
  // 都用新开的客户端：a、b 这时候都待在地图上，后面的检查还要用，这里不碰它们。
  // 这台临时服务器一个小时只让同一个网络新建 30 个账号，自测别处已经用了 22 个，所以这四段一共只新开四个，换着用
  /** 用已有的账号再连一条：同一个人开第二个页面，或者下线以后再上线 */
  const again = (c) => {
    const ws = new WebSocket(URL); const k = { ws, name: c.name, got: [], me: c.me, secret: c.secret };
    k.send = (m) => ws.send(JSON.stringify(m)); k.last = (t) => [...k.got].reverse().find((m) => m.t === t); k.all = (t) => k.got.filter((m) => m.t === t);
    ws.on('message', (d) => k.got.push(JSON.parse(d.toString())));
    k.ready = new Promise((res) => ws.on('open', () => { k.send({ t: 'hello', id: c.me.id, secret: c.secret }); res(); }));
    return k;
  };
  const off = async (c) => { try { c.ws.close(); } catch { /* 已断开 */ } await wait(250); };
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  /** 发一条、等回话：只认这一条发出去以后才到的那一条，没等到就是 null（免得把上一次的回话当成这一次的） */
  const ask = async (c, m, t, ms = 150) => { const n = c.all(t).length; c.send(m); await wait(ms); return c.all(t)[n] || null; };
  const counts = (c) => ask(c, { t: 'scene.counts' }, 'scene.counts');
  const page = (c, id) => ask(c, { t: 'profile.get', id }, 'profile');
  const board = (c) => ask(c, { t: 'rank.list' }, 'rank');
  const tell = (c, m) => ask(c, { t: 'profile', ...m }, 'me');
  const draw = (c) => ask(c, { t: 'origin.draw' }, 'origin');
  /** c 现在在街上看到的 who（没看到是 undefined） */
  const sees = (c, who) => c.last('peers')?.list?.find((p) => p.id === who.me.id);
  const TAGS = ['tl', 'c', 'h', 'tid'];
  const d1 = client('进楼的阿杰'), d2 = client('进楼的小雯'); await Promise.all([d1.ready, d2.ready]); await wait(300);

  // 一、门牌：进楼时在位置消息里多报一个 at，服务器按门牌数账号
  const AT = 'p.hqb.market.0', HQB = 'street:hqb';
  d1.send({ t: 'state', scene: HQB, x: 0, z: 0, at: AT }); d2.send({ t: 'state', scene: HQB, x: 1, z: 1, at: AT }); await wait(150);
  let sc = await counts(d1);
  check('门牌：两个人报同一栋楼，这栋楼里是 2 人；这条街的人数照旧把他们算上', same(sc?.rooms, { [AT]: 2 }) && sc.counts?.[HQB] === 2, JSON.stringify(sc));
  const d1b = again(d1); await d1b.ready; await wait(300);
  d1b.send({ t: 'state', scene: HQB, x: 2, z: 2, at: 's.hqb.3' }); await wait(150); sc = await counts(d2);
  check('门牌：一个账号开两个页面只算一次，各栋楼加起来还是 2 人', Object.values(sc?.rooms || {}).reduce((x, y) => x + y, 0) === 2 && sc.rooms[AT] >= 1 && sc.counts?.[HQB] === 2, JSON.stringify(sc));
  await off(d1b);
  const JUNK_AT = [5, true, null, ['p.hqb.market.0'], { at: AT }, '', ' ' + AT, AT + '\n', '<b>' + AT + '</b>', 'p.hqb.' + 'a'.repeat(40) + '.0', 'p.hqb.market', 'P.HQB.MARKET.0', 's.hqb.1234', 't.1234.5', 'h:3', '__proto__', 'constructor'];
  const n0 = d2.all('scene.counts').length;
  for (const bad of JUNK_AT) { d2.send({ t: 'state', scene: HQB, x: 1, z: 1, at: bad }); d2.send({ t: 'scene.counts' }); }
  await wait(300);
  const afterJunk = d2.all('scene.counts').slice(n0);
  check('门牌：乱七八糟的门牌（数字、数组、带尖括号的、太长的、写不全的）一概不记，报的人算不在楼里', afterJunk.length === JUNK_AT.length && afterJunk.every((r) => same(r.rooms, { [AT]: 1 }) && r.counts?.[HQB] === 2), JSON.stringify(afterJunk.map((r) => r.rooms).find((r) => !same(r, { [AT]: 1 })) || ''));
  d1.send({ t: 'state', scene: HQB, x: 0, z: 0 }); await wait(100); sc = await counts(d1);
  check('门牌：不带门牌的位置消息就是出了楼', same(sc?.rooms, {}) && sc.counts?.[HQB] === 2, JSON.stringify(sc));
  d1.send({ t: 'state', scene: HQB, x: 0, z: 0, at: AT }); d2.send({ t: 'state', scene: 'map', x: 0, z: 0, at: 't.41.17' }); await wait(120);
  const onMap = await counts(d2), onStreet = await counts(d1);
  check('门牌：只列和提问的人同一个场景里的楼（在地图上看不到街上的门牌，在街上也看不到地图上的）', same(onMap?.rooms, { 't.41.17': 1 }) && same(onStreet?.rooms, { [AT]: 1 }) && onMap.counts?.[HQB] === 1, JSON.stringify([onMap?.rooms, onStreet?.rooms]));
  d1.send({ t: 'state', scene: HQB, x: 3, z: 4 }); d2.send({ t: 'state', scene: HQB, x: 5, z: 6 }); await wait(350);
  const both = sees(d1, d2)?.x === 5 && sees(d2, d1)?.x === 3;
  d1.send({ t: 'state', scene: HQB, x: 3, z: 4, at: AT }); await wait(350);
  const n1 = d1.all('peers').length; await wait(350);
  check('门牌：进了楼的人不再出现在街上的人那里（不会僵在门口），自己也不再收街上的位置', both && d2.last('peers')?.list?.length === 0 && d1.all('peers').length === n1, JSON.stringify({ both, left: d2.last('peers')?.list?.length, more: d1.all('peers').length - n1 }));
  d1.send({ t: 'state', scene: HQB, x: 3, z: 4 }); await wait(350);
  check('门牌：出了楼回到街上，互相又看得见', sees(d2, d1)?.x === 3 && sees(d1, d2)?.x === 5);

  // 二、家当：别人看得到的那一份记录，和「谁能看」
  const SHOW = { home: 'baishizhou', own: 1, homes: 2, plots: 1, car: 'suv', eb: 2, tl: 3, ach: 12, tid: 'gold' }, NINE = Object.keys(SHOW).sort().join();
  d1.send({ t: 'rank.put', worth: 345678, day: 40, job: 'Programmer' }); d1.send({ t: 'show.put', show: SHOW, ask: 1 }); await wait(150);
  let pf = await page(d2, d1.me.id);
  check('家当：存得上，回话里是现在的「谁能看」；陌生人在主页上看得到车、房和身家', d1.last('show.ok')?.hide === 0 && pf?.who?.id === d1.me.id && pf.friend === false && same(pf.show, SHOW) && pf.rank?.worth === 345678, JSON.stringify(pf?.show));
  const okN = d1.all('show.ok').length;
  d1.ws.send('{"t":"show.put","show":{"__proto__":{"car":"lux"},"constructor":{"prototype":{"x":1}},"home":"../etc","own":"yes","homes":1e308,"plots":-5,"car":"<img src=x>","eb":2.9,"tl":null,"ach":"12","tid":["gold"],"money":999999,"no":"12345678"}}'); await wait(150);
  const junk = (await page(d2, d1.me.id))?.show || {};
  check('家当：垃圾家当不崩；车和住处变空，数字是整数且不越界，多出来的键（钱、枫信号）一个不留；没问就不回话', Object.keys(junk).sort().join() === NINE && same(junk, { home: '', own: 0, homes: 9, plots: 0, car: '', eb: 2, tl: 0, ach: 0, tid: '' }) && d1.all('show.ok').length === okN, JSON.stringify(junk));
  d1.send({ t: 'show.put', show: SHOW }); for (const bad of [null, 'suv', 7, [SHOW]]) d1.send({ t: 'show.put', show: bad }); await wait(150);
  check('家当：不是对象的家当不收，原来那一份还在', same((await page(d2, d1.me.id))?.show, SHOW));
  d1.send({ t: 'show.put', hide: 2 }); await wait(150);
  pf = await page(d2, d1.me.id); let rk = await board(d2); const own = await page(d1, d1.me.id), ownRk = await board(d1);
  check('家当：选了「不公开」，陌生人拿到的身家和家当都是空的，榜上没有这个人；本人照样看得到自己的，只改「谁能看」不会把家当清掉', d1.last('show.ok')?.hide === 2 && !!pf && pf.rank === null && pf.show === null && !!rk && !rk.list.some((x) => x.id === d1.me.id) && same(own?.show, SHOW) && own.rank?.worth === 345678 && ownRk?.me === 0, JSON.stringify({ rank: pf?.rank, show: pf?.show, me: ownRk?.me }));
  d1.send({ t: 'show.put', hide: 1 }); await wait(150); pf = await page(d2, d1.me.id);
  const strangerBlind = !!pf && pf.rank === null && pf.show === null;
  d2.send({ t: 'dm', to: d1.me.id, text: 'Hello there' }); d1.send({ t: 'dm', to: d2.me.id, text: 'Hi back' }); await wait(150);
  d2.send({ t: 'friend.add', id: d1.me.id, hi: '加个好友' }); await wait(150); d1.send({ t: 'friend.accept', id: d2.me.id }); await wait(200);
  pf = await page(d2, d1.me.id); rk = await board(d2);
  check('家当：选了「只给好友」，陌生人看不到，加上好友就看得到；照样不上榜', d1.last('show.ok')?.hide === 1 && strangerBlind && pf?.friend === true && same(pf.show, SHOW) && pf.rank?.worth === 345678 && !!rk && !rk.list.some((x) => x.id === d1.me.id), JSON.stringify({ strangerBlind, show: pf?.show }));
  d1.send({ t: 'show.put', hide: 2 }); await wait(120); pf = await page(d2, d1.me.id);
  const okN2 = d1.all('show.ok').length; for (const bad of [3, -1, '0', null, [0], 1.5]) d1.send({ t: 'show.put', hide: bad }); await wait(200);
  const okJunk = d1.all('show.ok').slice(okN2);
  check('家当：「不公开」对好友也算数；「谁能看」只认 0、1、2，别的值不动原来的', !!pf && pf.friend === true && pf.rank === null && pf.show === null && okJunk.length === 6 && okJunk.every((m) => m.hide === 2), JSON.stringify(okJunk.map((m) => m.hide)));
  d1.send({ t: 'show.put', hide: 0 }); d2.send({ t: 'rank.put', worth: 999999, day: 5, job: '' }); d2.send({ t: 'show.put', hide: 2 }); await wait(150);
  rk = await board(d1); const row = rk?.list?.find((x) => x.id === d1.me.id), hidRk = await board(d2);
  check('家当：改回「所有人」又上榜了，这一行带着家当和出身（没抽过签是空的）；名次只在榜上的人里数，藏起来的人没有名次', same(row?.show, SHOW) && row.worth === 345678 && row.og === '' && rk.me >= 1 && rk.list[rk.me - 1]?.id === d1.me.id && !rk.list.some((x) => x.id === d2.me.id) && hidRk?.me === 0, JSON.stringify({ me: rk?.me, at: rk?.list?.findIndex((x) => x.id === d1.me.id), hid: hidRk?.me }));
  await wait(350); const tag = sees(d2, d1), plain = sees(d1, d2);
  check('家当：同一条街上的人带着称号、车、几套房；没报过家当的人一个键也不多', tag?.tl === 3 && tag.c === 'suv' && tag.h === 2 && tag.tid === 'gold' && !!plain && TAGS.every((k) => !(k in plain)), JSON.stringify([tag, plain]));
  d1.send({ t: 'show.put', hide: 1 }); await wait(350); const hid = sees(d2, d1);
  check('家当：不是「所有人」可见的时候街上不带这几样（好友也一样）', !!hid && hid.x === 3 && TAGS.every((k) => !(k in hid)), JSON.stringify(hid));
  d1.send({ t: 'show.put', hide: 0 }); d1.send({ t: 'room.put', furn: [{ t: 'bed', x: 0, z: 0, r: 0 }], home: 'baishizhou' });
  d1.send({ t: 'feed.post', app: 'red', text: '自测：首付凑够了，在帕克代尔上车', tag: 'Good News' }); await wait(200); d1.send({ t: 'feed.post', app: 'red', text: '自测：平常的一条' }); await wait(200);
  const brag = d1.last('feed')?.list?.find((p) => p.tag === 'Good News'), usual = d1.last('feed')?.list?.find((p) => p.text === '自测：平常的一条');
  d2.send({ t: 'feed.like', id: usual?.id }); await wait(150); /* 作者还在线：这个赞当场就看得到，不记进「你不在的时候」 */
  await off(d1);
  let rd = await ask(d2, { t: 'room.get', id: d1.me.id }, 'room.data', 200);
  check('家当：去好友家串门，看得到这间屋是 TA 自己买下的、TA 开什么车', rd?.own === 1 && rd.car === 'suv' && rd.home === 'baishizhou', JSON.stringify({ own: rd?.own, car: rd?.car }));
  d2.send({ t: 'feed.like', id: brag?.id }); await wait(120);
  d2.send({ t: 'room.get', id: d1.me.id }); d2.send({ t: 'feed.like', id: brag?.id }); d2.send({ t: 'feed.like', id: brag?.id }); await wait(200); /* 再串一次门、取消又点上：同一个人只留一条 */
  const back1 = again(d1); await back1.ready; await wait(400);
  const bk = back1.last('back');
  check('回来：不在的时候好友来串过门、给喜报点了赞，再登录时收到（排在欢迎消息后面）；同一个人只记一条，在线时收到的赞不算', back1.all('back').length === 1 && bk.visits.length === 1 && bk.visits[0].id === d2.me.id && bk.visits[0].name === d2.name && bk.likes.length === 1 && bk.likes[0].id === d2.me.id && bk.likes[0].k === 1 && same(bk.news, []) && back1.got.findIndex((m) => m.t === 'back') > back1.got.findIndex((m) => m.t === 'welcome'), JSON.stringify(bk || null));
  await off(back1);
  const back2 = again(d1); await back2.ready; await wait(400);
  check('回来：送到过的单子就清了，再登录一次不会再收到', !!back2.last('welcome') && back2.all('back').length === 0);
  back2.send({ t: 'show.put', show: { ...SHOW, home: 'shangsha' } }); await wait(120); rd = await ask(d2, { t: 'room.get', id: d1.me.id }, 'room.data', 200);
  const moved = rd?.own === 0 && rd.car === 'suv';
  back2.send({ t: 'show.put', show: SHOW, hide: 2 }); await wait(120); rd = await ask(d2, { t: 'room.get', id: d1.me.id }, 'room.data', 200);
  check('家当：家当里住的那套和这间屋对不上就不算自己买的；选了「不公开」，来串门的人这两样都看不到，屋里的布置照常', moved && rd?.own === 0 && rd.car === '' && rd.furn.length === 1, JSON.stringify({ moved, own: rd?.own, car: rd?.car }));
  back2.send({ t: 'show.put', hide: 0 });

  // 三、出身签和名字：签由服务器抽、服务器记；名字和形象在服务器上过一遍
  const o1 = client('抽签的小陈'); await o1.ready; await wait(300);
  const LOTS = ['rich', 'wealthy', 'grad', 'debt', 'poor'];
  const lot = await draw(o1);
  check('出身签：新账号抽到五种之一，是新抽的，下一支要等 24 小时；开局之前别人看不到出身', LOTS.includes(lot?.id) && lot.fresh === true && lot.down === false && lot.next === lot.at + 24 * 3600e3 && Math.abs(Date.now() - lot.at) < 10000 && o1.me.og === '', JSON.stringify(lot));
  const lot2 = await draw(o1);
  check('出身签：再抽一次还是同一支，不是新的', lot2?.id === lot?.id && lot2.at === lot.at && lot2.fresh === false, JSON.stringify(lot2));
  const fake = lot?.id === 'wealthy' ? 'rich' : 'wealthy'; /* 一支不是抽出来的、也不是白手起家的签 */
  const og1 = (await tell(o1, { origin: fake }))?.me?.og, og2 = (await tell(o1, { origin: lot?.id }))?.me?.og, seen = (await page(d2, o1.me.id))?.who?.og;
  check('出身签：报上抽到的那支，别人在主页上看到的就是它；冒充别的出身不作数', og1 === '' && og2 === lot?.id && seen === lot?.id, JSON.stringify({ lot: lot?.id, fake, og1, og2, seen }));
  const og3 = (await tell(o1, { origin: 'poor' }))?.me?.og, og4 = (await tell(o1, { origin: lot?.id }))?.me?.og, og5 = (await tell(o1, { origin: 7 }))?.me?.og, lot3 = await draw(o1);
  check('出身签：放下以后按白手起家算，这支签的 24 小时里接不回来', og3 === 'poor' && og4 === 'poor' && og5 === 'poor' && lot3?.id === lot?.id && lot3.fresh === false && lot3.down === (lot?.id !== 'poor'), JSON.stringify({ lot: lot?.id, og3, og4, og5, lot3 }));
  d2.send({ t: 'save.put', data: JSON.stringify({ created: true, money: 1 }), mins: 5 }); await wait(250);
  const none = await draw(d2); d2.send({ t: 'save.clear' }); await wait(150); const first = await draw(d2);
  check('出身签：云端有存档的账号不出新签（没抽过的回一个空的，由本机规则接手）；清掉存档以后才抽', !!none && none.id === '' && none.fresh === undefined && LOTS.includes(first?.id) && first.fresh === true, JSON.stringify([none, first]));
  const m1 = await tell(o1, { name: '13800138000', look: 15432 });
  check('名字：拿 11 位数字当名字不收，回话里带着原因；形象照样存下，名字没变，也不另外报错', typeof m1?.nameBad === 'string' && m1.nameBad.includes('Contact info') && m1.me.look === 15432 && m1.me.name === '抽签的小陈' && !m1.nameSet && !m1.nameFixed && o1.all('err').length === 0, JSON.stringify(m1));
  const m2 = await tell(o1, { name: '12345' }), m3 = await tell(o1, { name: 'S t a f f' }), m4 = await tell(o1, { name: 'ＧＭ' });
  check('名字：不能全是数字，不能冒充官方（中间加空格、换成全角也一样）', m2?.nameBad === 'A name can\'t be all numbers' && m3?.nameBad === 'This name could be mistaken for staff or an organization. Pick another one' && m4?.nameBad === m3.nameBad && m4.me.name === '抽签的小陈', JSON.stringify([m2?.nameBad, m3?.nameBad, m4?.nameBad]));
  const m5 = await tell(o1, { name: ' Ｊａｙ小陈 ' }), m6 = await tell(o1, { name: 'Jay小陈' });
  check('名字：合规的新名字换得上（全角字母存成半角），回话里说换了；再报同一个名字不算换', m5?.nameSet === true && m5.me.name === 'Jay小陈' && !m5.nameBad && !!m6 && !m6.nameSet && !m6.nameBad && m6.me.name === 'Jay小陈', JSON.stringify([m5, m6]));
  const looks = []; for (const look of [999999999, 'x', -5, 1e308, 4321.9, 304215432]) looks.push((await tell(o1, { look }))?.me?.look);
  pf = await page(d2, o1.me.id);
  check('形象：九位的编码存得下，别人看到的也是它；越界的位清零，不是数字的、负的、太大的按 0', same(looks, [13393, 0, 0, 0, 4321, 304215432]) && pf?.who?.look === 304215432 && pf.who.name === 'Jay小陈', JSON.stringify(looks));
  const o2 = client('Live Support'); await o2.ready; await wait(300);
  check('名字：建号时带一个冒充官方的名字，拿到的是默认名', !!o2.me && o2.me.name === 'Newcomer' + o2.me.no.slice(-4), o2.me?.name);

  // 四、分享的次数：只给今天的统计加一，不记是谁，不回消息
  const today = () => new Promise((res) => {
    const w = new WebSocket(URL); const timer = setTimeout(() => { try { w.close(); } catch { /* 已断开 */ } res({}); }, 1500);
    w.on('open', () => w.send(JSON.stringify({ t: 'admin', token: 'selftest-admin-token', op: 'stats' })));
    w.on('message', (d) => { const r = JSON.parse(d.toString()); if (r.t === 'admin') { clearTimeout(timer); w.close(); res(r.days?.[r.days.length - 1] || {}); } });
    w.on('error', () => { clearTimeout(timer); res({}); });
  });
  const day0 = await today(), got0 = o2.got.length;
  for (const m of [{ how: 'save', kind: 'ach' }, { how: 'open', kind: 'origin' }, { how: 'open', kind: 'nope' }, { how: '__proto__', kind: 'ach' }, { how: ['save'], kind: 'ach' }, { how: 'constructor' }, { kind: 'origin' }]) o2.send({ t: 'share.log', ...m });
  await wait(250);
  const day1 = await today(), more = (d, k) => (d[k] || 0) - (day0[k] || 0);
  check('分享：只记次数（存图 1 次、打开 2 次、其中出身签 1 次）；不认的动作和卡不记，也不回消息', more(day1, 'sh_save') === 1 && more(day1, 'sh_open') === 2 && more(day1, 'shk_origin') === 1 && more(day1, 'shk_ach') === 0 && ['shk_nope', 'sh___proto__', 'sh_constructor', 'sh_undefined', 'sh_hold'].every((k) => day1[k] === undefined) && !o2.got.slice(got0).some((m) => m.t === 'err' || String(m.t).startsWith('share')), JSON.stringify(day1));
  for (let i = 0; i < 40; i++) o2.send({ t: 'share.log', how: 'copy', kind: 'life' });
  await wait(300);
  const day2 = await today();
  check('分享：一个人一天最多记 30 次，多发的不算', more(day2, 'sh_copy') === 27 && more(day2, 'sh_save') === 1 && more(day2, 'sh_open') === 2, JSON.stringify(day2));
  for (const c of [d2, back2, o1, o2]) { try { c.ws.close(); } catch { /* 已断开 */ } } await wait(150);
}

{
  // ── 2026-11-27 加：云存档的版本号（规格 accounts 3.6）。两台设备登同一个账号时，拿着旧版本号的那台传不上去，不会悄悄盖掉另一台的进度 ──
  // 用新开的账号：a 的云存档前面清过，借它会和前面的检查搅在一起
  const v1 = client('存档两头跑的阿珍'); await v1.ready; await wait(300);
  const w0 = v1.last('welcome');
  /** 传一份存档，等回话（save.ok 或 save.stale），没等到是 null */
  const put = async (m) => { const n = v1.got.length; v1.send({ t: 'save.put', ...m }); await wait(250); return v1.got.slice(n).find((x) => x.t === 'save.ok' || x.t === 'save.stale') || null; };
  /** 拉一次云存档，没有就是 null */
  const pull = async () => { const n = v1.got.length; v1.send({ t: 'save.get' }); await wait(250); return v1.got.slice(n).find((x) => x.t === 'save.data') || null; };
  const life = (money) => JSON.stringify({ created: true, money });
  const moneyOf = (r) => { try { return JSON.parse(r?.data || '{}').money; } catch { return undefined; } };
  const r1 = await put({ data: life(1), mins: 100 }), r2 = await put({ data: life(2), mins: 200 });
  check('存档版本号：新账号的欢迎消息里云端是第 0 版；不带版本号的照旧收下，回 save.ok 和新的版本号，每存一次都变大', w0?.saveAt === 0 && w0.saveMins === 0 && r1?.t === 'save.ok' && r1.at > 0 && r2?.t === 'save.ok' && r2.at > r1.at, JSON.stringify([w0?.saveAt, w0?.saveMins, r1, r2]));
  const r3 = await put({ data: life(3), mins: 300, base: r1?.at }), r3b = await put({ data: life(3), mins: 300, base: String(r2?.at) }), g3 = await pull();
  check('存档版本号：拿着旧版本号传的不收，回 save.stale 带云端现在的版本号和分钟数；版本号写法不对的也不收；云端还是原来那份，拉下来带着版本号', r3?.t === 'save.stale' && r3.at === r2?.at && r3.mins === 200 && r3b?.t === 'save.stale' && moneyOf(g3) === 2 && g3.at === r2?.at && g3.mins === 200, JSON.stringify([r3, r3b, g3 && { at: g3.at, mins: g3.mins }]));
  const r4 = await put({ data: life(4), mins: 400, base: r2?.at }), r5 = await put({ data: life(5), mins: 50, base: r2?.at, force: true }), g5 = await pull();
  check('存档版本号：版本号对得上的收下；玩家选了「用这台的」（force）时拿着旧版本号也收下，盖掉云端那份', r4?.t === 'save.ok' && r4.at > r2?.at && r5?.t === 'save.ok' && r5.at > r4.at && moneyOf(g5) === 5 && g5.at === r5.at && g5.mins === 50, JSON.stringify([r4, r5, g5?.at]));
  const n0 = v1.got.length; v1.send({ t: 'save.clear' }); await wait(200); const cl = v1.got.slice(n0).find((x) => x.t === 'save.ok');
  const r6 = await put({ data: life(6), mins: 600, base: r5?.at }), g6 = await pull();
  check('存档版本号：清掉云存档回 save.ok 版本号 0；另一台设备拿着清之前的版本号再传会被拦下（它手里是被「重新开始」掉的那段人生），云端还是空的', cl?.at === 0 && r6?.t === 'save.stale' && r6.at === 0 && r6.mins === 0 && g6 === null, JSON.stringify([cl, r6, !!g6]));
  try { v1.ws.close(); } catch { /* 已断开 */ }
}

if (!process.env.DATA_DIR) console.log('（跳过邮箱账号那一段：没有 DATA_DIR，读不到开发发件箱里的验证码。用 npm run server:test 跑才有这一段）');
else {
  // ── 2026-11-27 加：邮箱账号（规格 accounts 3.1–3.5、T7）。要验证码 → 绑定 → 另一台设备用邮箱找回 → 换钥匙把它退出 ──
  // 临时服务器带着 MAIL_MODE=dev：信写进数据目录的 outbox.jsonl，验证码从那里读，不经过网络发给浏览器。
  // 同一个邮箱两封信至少隔 60 秒，所以「第二台设备找回」要等第一封满 60 秒：先把用不着等的检查做完，再等剩下的时间。
  // 只用这一段新开的三个账号（不借 a、b、c2：a 的云存档清过，c2 刚换过钥匙）。输错验证码一共 6 次，不到同一个网络一小时 10 次的锁
  const { readFileSync } = await import('node:fs'); const { join } = await import('node:path');
  const DIR = process.env.DATA_DIR, tag = randomBytes(3).toString('hex');
  const MAIL_A = `bind-${tag}@example.com`, MAIL_B = `wrong-${tag}@example.com`, MAIL_C = `second-${tag}@example.com`, MAIL_N = `nobody-${tag}@example.com`, MASK_A = 'b***@example.com';
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  /** 发一条、等回话：这一条发出去以后到的第一条 acct.* 消息，没等到是 null */
  const acct = async (c, m, ms = 300) => { const n = c.got.length; c.send(m); await wait(ms); return c.got.slice(n).find((x) => String(x.t).startsWith('acct.')) || null; };
  const outbox = () => { try { return readFileSync(join(DIR, 'outbox.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
  /** 发给这个地址的最后一封信里的验证码 */
  const codeOf = (email) => /verification code (\d{6})/.exec([...outbox()].reverse().find((x) => x.to === email)?.subject || '')?.[1] || '';
  /** 一个肯定不对的 6 位码 */
  const wrongOf = (code) => String((Number(code) + 1) % 1e6).padStart(6, '0');
  const until = async (t) => { const d = t - Date.now(); if (d > 0) await wait(d); };
  /** 拿某一把钥匙登一个已有的账号（另一台设备）。code 是连接被关掉时的代码 */
  const login = async (id, secret) => {
    const ws = new WebSocket(URL); const k = { ws, got: [], code: 0 };
    k.send = (m) => ws.send(JSON.stringify(m)); k.last = (t) => [...k.got].reverse().find((m) => m.t === t); k.all = (t) => k.got.filter((m) => m.t === t);
    ws.on('message', (d) => k.got.push(JSON.parse(d.toString()))); ws.on('close', (c) => { k.code = c; }); ws.on('error', () => { /* 下面的检查会报出来 */ });
    await new Promise((res) => { ws.on('open', res); ws.on('close', res); }); try { k.send({ t: 'hello', id, secret }); } catch { /* 没连上 */ } await wait(400);
    return k;
  };
  const e1 = client('绑邮箱的阿强'), e2 = client('换手机的阿强'), e3 = client('输错码的阿强'); await Promise.all([e1.ready, e2.ready, e3.ready]); await wait(300);
  const w1 = e1.last('welcome');
  check('邮箱：临时服务器用的是开发发件箱；没绑过的账号，欢迎消息里邮箱是空的、一台设备', w1?.acct?.mail === 'dev' && w1.acct.mask === '' && w1.acct.devices === 1, JSON.stringify(w1?.acct));
  if (w1?.acct?.mail !== 'dev' || !e1.me || !e2.me || !e3.me) console.log('（邮箱不是开发模式，或者有账号没登上：后面的邮箱检查跳过。MAIL_MODE=dev 遇到 NODE_ENV=production、TRUST_PROXY、ALLOWED_ORIGINS 任一样都不认）');
  else {
    // 一、要验证码：地址照规矩整理（大写、首尾空白），回的是打了码的地址；验证码只进发件箱，信里没有链接
    const box0 = outbox().length;
    const s1 = await acct(e1, { t: 'acct.code', email: `  BIND-${tag.toUpperCase()}@Example.COM ` }); const tA = Date.now();
    const sN = await acct(e2, { t: 'acct.code', email: MAIL_N }); const tN = Date.now(); /* 这个没绑过的邮箱后面还要再找一次，也要等满 60 秒，所以趁早要 */
    const mailA = outbox().slice(box0).find((x) => x.to === MAIL_A), codeA = codeOf(MAIL_A);
    check('邮箱：要验证码回打了码的地址、60 秒后能重发、10 分钟有效；发件箱多了一封，地址整理过，信里有 6 位验证码、没有链接；回话里没有验证码也没有地址原文', s1?.t === 'acct.sent' && s1.mask === MASK_A && s1.wait === 60 && s1.ttl === 600 && s1.dev === true && outbox().length === box0 + 2 && !!mailA && /^\d{6}$/.test(codeA) && mailA.subject === `Toronto Days verification code ${codeA}` && mailA.text.includes(codeA) && !/https?:|www\.|:\/\//i.test(mailA.subject + mailA.text) && !JSON.stringify(s1).includes(codeA) && !JSON.stringify(s1).includes(MAIL_A), JSON.stringify({ s1, mail: mailA?.subject }));
    const s2 = await acct(e1, { t: 'acct.code', email: MAIL_A });
    check('邮箱：同一个邮箱 60 秒内再要验证码被拦，说还要等几秒；没有多发信', s2?.t === 'acct.err' && s2.why === 'wait' && s2.wait > 0 && s2.wait <= 60 && s2.msg === `Too soon. You can send again in ${s2.wait} seconds` && outbox().length === box0 + 2, JSON.stringify(s2));
    // 二、找回一个没绑过的邮箱：none，什么都不绑
    const fN = await acct(e2, { t: 'acct.verify', email: MAIL_N, code: codeOf(MAIL_N), why: 'find' });
    check('邮箱：找回一个没绑过的邮箱回 none（照规格的原话）', sN?.t === 'acct.sent' && fN?.t === 'acct.err' && fN.why === 'none' && fN.msg === 'No character is linked to this email yet. Did you use a different email back then?', JSON.stringify([sN, fN]));
    // 三、输错验证码
    const bad1 = await acct(e1, { t: 'acct.verify', email: MAIL_A, code: wrongOf(codeA), why: 'bind' });
    check('邮箱：验证码错一次，告诉还能试 4 次', bad1?.t === 'acct.err' && bad1.why === 'code' && bad1.left === 4 && bad1.msg === 'Wrong code. 4 tries left', JSON.stringify(bad1));
    const sB = await acct(e3, { t: 'acct.code', email: MAIL_B }), codeB = codeOf(MAIL_B);
    const fmt = await acct(e3, { t: 'acct.verify', email: MAIL_B, code: '12ab56', why: 'bind' });
    const wrongs = []; for (let i = 0; i < 5; i++) wrongs.push(await acct(e3, { t: 'acct.verify', email: MAIL_B, code: wrongOf(codeB), why: 'bind' }));
    const late = await acct(e3, { t: 'acct.verify', email: MAIL_B, code: codeB, why: 'bind' });
    check('邮箱：格式不对的验证码不算次数；另一个邮箱错满 5 次，这个验证码作废，之后对的码也不认，要重新发', sB?.t === 'acct.sent' && /^\d{6}$/.test(codeB) && fmt?.why === 'format' && fmt.msg === 'The code is 6 digits' && same(wrongs.map((r) => r?.left), [4, 3, 2, 1, 0]) && wrongs[4]?.msg === 'Too many wrong tries. This code is void, so send a new one' && late?.t === 'acct.err' && late.why === 'expired' && late.msg === 'That code has expired. Send a new one', JSON.stringify({ fmt, lefts: wrongs.map((r) => r?.left), late }));
    // 四、绑定：对的码 → acct.ok；对照表单独存在 accounts.json；断开重连以后欢迎消息里还是绑着的
    const ok1 = await acct(e1, { t: 'acct.verify', email: MAIL_A, code: codeA, why: 'bind' });
    let table = null; try { table = JSON.parse(readFileSync(join(DIR, 'accounts.json'), 'utf8')); } catch { /* 下面的检查会报出来 */ }
    try { e1.ws.close(); } catch { /* 已断开 */ } await wait(250);
    const e1b = await login(e1.me.id, e1.secret), w1b = e1b.last('welcome');
    check('邮箱：对的码绑上了；邮箱对照表单独存在 accounts.json 里；断开重连以后欢迎消息里还是这个打了码的地址', ok1?.t === 'acct.ok' && ok1.mask === MASK_A && table?.mail?.[MAIL_A]?.uid === e1.me.id && w1b?.me?.id === e1.me.id && w1b.acct?.mask === MASK_A && w1b.acct.devices === 1, JSON.stringify({ ok1, row: table?.mail?.[MAIL_A], acct: w1b?.acct }));
    const sC = await acct(e1b, { t: 'acct.code', email: MAIL_C }), bC = await acct(e1b, { t: 'acct.verify', email: MAIL_C, code: codeOf(MAIL_C), why: 'bind' });
    check('邮箱：已经绑了邮箱的角色再绑一个新邮箱回 bound，说的是原来那个（打了码）', sC?.t === 'acct.sent' && bC?.t === 'acct.err' && bC.why === 'bound' && bC.msg === `This character is already linked to ${MASK_A}. Changing the email will be available later`, JSON.stringify(bC));
    /* 第一个人先传一份存档（第 3 天）：第二台设备找回时要看到「第几天」，登进去以后要有云存档 */
    const nS = e1b.got.length; e1b.send({ t: 'save.put', data: JSON.stringify({ created: true, money: 2880 }), mins: 2880 }); await wait(250); const sv = e1b.got.slice(nS).find((x) => x.t === 'save.ok');

    // 五、等第一封信满 60 秒，第二台设备（e2 那个游客）用同一个邮箱找回
    await until(Math.max(tA, tN) + 60500);
    const sA2 = await acct(e2, { t: 'acct.code', email: MAIL_A }), found = await acct(e2, { t: 'acct.verify', email: MAIL_A, code: codeOf(MAIL_A), why: 'find' });
    check('邮箱：绑过的邮箱要验证码，回话和没绑过的长得一样；第二台设备找回，拿到那边的名字和第几天，回话里没有地址原文', sA2?.t === 'acct.sent' && same(Object.keys(sA2).sort(), Object.keys(sN || {}).sort()) && found?.t === 'acct.found' && typeof found.ticket === 'string' && found.ticket.length >= 16 && found.name === '绑邮箱的阿强' && found.day === 3 && found.mask === MASK_A && !JSON.stringify(found).includes(MAIL_A), JSON.stringify(found));
    const SECRET2 = randomBytes(16).toString('hex'), told0 = e1b.all('ok').length;
    const inn = await acct(e2, { t: 'acct.enter', ticket: found?.ticket, secret: SECRET2 });
    const n1 = await login(e1.me.id, SECRET2), old = await login(e1.me.id, e1.secret);
    const wn = n1.last('welcome'), tell = e1b.all('ok').slice(told0).find((x) => String(x.msg).includes('was just signed in by email on another device'));
    check('邮箱：换进那个角色（acct.in 是第一个人的编号）；新钥匙登得上、云端有存档、两台设备；第一个人的旧钥匙也还登得上，在线的那台没被踢，而且收到了提示', inn?.t === 'acct.in' && inn.id === e1.me.id && wn?.me?.id === e1.me.id && wn.hasSave === true && wn.saveAt === sv?.at && wn.saveMins === 2880 && wn.acct?.mask === MASK_A && wn.acct.devices === 2 && !!old.last('welcome') && e1b.ws.readyState === 1 && tell?.msg === 'This character was just signed in by email on another device. If that wasn\'t you: Phone → Settings → Get a new key, and every other device will be signed out.', JSON.stringify({ inn, acct: wn?.acct, saveAt: wn?.saveAt, sv: sv?.at, oldOk: !!old.last('welcome'), up: e1b.ws.readyState, tell: tell?.msg }));
    try { old.ws.close(); } catch { /* 已断开 */ }
    const again1 = await acct(e2, { t: 'acct.enter', ticket: found?.ticket, secret: randomBytes(16).toString('hex') });
    check('邮箱：一张票只能用一次', again1?.t === 'acct.err' && again1.why === 'ticket' && again1.msg === 'That took too long. Request a new code', JSON.stringify(again1));
    const sN2 = await acct(e2, { t: 'acct.code', email: MAIL_N }), fN2 = await acct(e2, { t: 'acct.verify', email: MAIL_N, code: codeOf(MAIL_N), why: 'find' });
    check('邮箱：没绑过的邮箱再找一次还是 none（上一次没被顺手绑上）', sN2?.t === 'acct.sent' && fN2?.t === 'acct.err' && fN2.why === 'none', JSON.stringify([sN2, fN2]));

    // 六、第一个人换一把钥匙：邮箱登录进来的那台被请下线，它的钥匙作废
    const ROT = randomBytes(16).toString('hex'), nR = e1b.got.length;
    e1b.send({ t: 'secret.rotate', secret: ROT }); await wait(400); const rot = e1b.got.slice(nR).find((x) => x.t === 'secret.ok' || x.t === 'err');
    const n2 = await login(e1.me.id, SECRET2), r2 = await login(e1.me.id, ROT);
    check('邮箱：第一个人换一把钥匙以后，邮箱登录进来的那台被请下线、它的钥匙再也登不上；新钥匙登得上，只剩一台设备', rot?.t === 'secret.ok' && n1.code === 4001 && !n2.last('welcome') && n2.code === 4001 && r2.last('welcome')?.acct?.devices === 1, JSON.stringify({ rot: rot?.t, kicked: n1.code, again: n2.code, devices: r2.last('welcome')?.acct?.devices }));

    // 七、邮箱原文只在 accounts.json：主数据文件每 3 秒整个重写、进 10 份备份和后台，里面只能有打了码的
    let dbText = ''; try { dbText = readFileSync(join(DIR, 'db.json'), 'utf8'); } catch { /* 下面的检查会报出来 */ }
    check('邮箱：主数据文件 db.json 里只有打了码的地址，没有邮箱原文', dbText.includes(MASK_A) && !dbText.includes(MAIL_A) && !dbText.includes(MAIL_N), `db.json ${dbText.length} 字`);
    for (const c of [e1b, e2, e3, n1, n2, r2]) { try { c.ws.close(); } catch { /* 已断开 */ } } await wait(150);
  }
}

{
  // ── 2026-11-27 加：同屋的玩家（规格 indoors 1.7、第 4 节、N7）。同一栋楼里的人问 at.who 看到彼此，谁在用第几个点也看得到，互相拉黑的互相看不到 ──
  // 新开三个账号（甲乙丙），不碰前面的人；门牌换一栋（圣劳伦斯的沙县小吃），和前面「门牌」那一段的太古广场分开
  const r1 = client('同屋的阿甲'), r2 = client('同屋的阿乙'), r3 = client('隔壁的阿丙'); await Promise.all([r1.ready, r2.ready, r3.ready]); await wait(300);
  const AT2 = 'p.dongmen.shaxian.0', DM = 'street:dongmen';
  /** 问一次这栋楼里还有谁，等回话（只认这一问以后到的那一条），没等到是 null */
  const who = async (c) => { const n = c.got.length; c.send({ t: 'at.who' }); await wait(200); return c.got.slice(n).find((x) => x.t === 'at.peers') || null; };
  const useOf = (r, c) => r?.list?.find((p) => p.id === c.me.id)?.use;
  for (const id of ['rebel', 'ballroom', 'comedy']) {
    const at = `p.${id}.sp_${id}.0`;
    for (const c of [r1, r2]) c.send({ t: 'state', scene: `street:${id}`, at, x: 0, z: 1 });
    await wait(150);
    const [first, second] = await Promise.all([who(r1), who(r2)]);
    check(`Two players meet in ${id}`, first?.list?.some(p => p.id === r2.me.id) && second?.list?.some(p => p.id === r1.me.id));
  }
  r1.send({ t: 'state', scene: DM, x: 0, z: 0, at: AT2 }); r2.send({ t: 'state', scene: DM, x: 1, z: 1, at: AT2 }); r3.send({ t: 'state', scene: DM, x: 2, z: 2 }); await wait(150);
  let w1 = await who(r1), w2 = await who(r2);
  check('同屋：两个人报同一栋楼，各自问 at.who 看得到对方、看不到自己；只有编号、名字、形象和点，没有枫信号', w1?.at === AT2 && w1.list?.length === 1 && w1.list[0].id === r2.me.id && w1.list[0].name === '同屋的阿乙' && w2?.list?.length === 1 && w2.list[0].id === r1.me.id && [...w1.list, ...w2.list].every((p) => Object.keys(p).sort().join() === 'id,look,name,use' && p.use === -1), JSON.stringify([w1, w2]));
  r1.send({ t: 'at.use', i: 3 }); await wait(100); const used = useOf(await who(r2), r1);
  r1.send({ t: 'at.use', i: 99 }); await wait(100); const big = useOf(await who(r2), r1);
  r1.send({ t: 'at.use', i: '3' }); await wait(100); const str = useOf(await who(r2), r1);
  check('同屋：甲报在用第 3 个点，乙看到 3；报 99、报字符串的，乙看到 −1', used === 3 && big === -1 && str === -1, JSON.stringify([used, big, str]));
  const street = await who(r3); r3.send({ t: 'state', scene: DM, x: 2, z: 2, at: 'p.dongmen.shaxian.1' }); await wait(150); const next = await who(r3);
  check('同屋：丙在街上问（自己不在楼里）回空表；进了同一条街的另一栋楼也看不到他们', street?.at === '' && Array.isArray(street.list) && street.list.length === 0 && next?.at === 'p.dongmen.shaxian.1' && next.list?.length === 0, JSON.stringify([street, next]));
  r1.send({ t: 'state', scene: DM, x: 0, z: 0 }); await wait(150); w2 = await who(r2);
  r1.send({ t: 'state', scene: DM, x: 0, z: 0, at: AT2 }); await wait(150); const backIn = await who(r2);
  check('同屋：甲不带门牌再报一次位置（出了楼），乙那里就没有甲了；甲回来，乙又看得到', w2?.list?.length === 0 && backIn?.list?.length === 1 && backIn.list[0].id === r1.me.id, JSON.stringify([w2, backIn]));
  r1.send({ t: 'block', id: r2.me.id }); await wait(200); w1 = await who(r1); w2 = await who(r2);
  const nSc = r2.all('scene.counts').length; r2.send({ t: 'scene.counts' }); await wait(150); const sc2 = r2.all('scene.counts')[nSc];
  check('同屋：甲拉黑乙以后，两个人互相都看不到；这栋楼的人数照算（2 人）', w1?.list?.length === 0 && w2?.list?.length === 0 && sc2?.rooms?.[AT2] === 2, JSON.stringify([w1, w2, sc2?.rooms]));
  for (const c of [r1, r2, r3]) { try { c.ws.close(); } catch { /* 已断开 */ } } await wait(150);
}

{
  // 全城大屏。前面“乱发消息”那一轮可能已经把大屏订走了：先看管理员能不能把它撤下来
  const removed = await new Promise((res) => {
    const w = new WebSocket(URL); const timer = setTimeout(() => { try { w.close(); } catch { /* 已断开 */ } res(null); }, 1500);
    w.on('open', () => w.send(JSON.stringify({ t: 'admin', token: 'selftest-admin-token', op: 'delad' })));
    w.on('message', (d) => { const r = JSON.parse(d.toString()); if (r.t === 'admin') { clearTimeout(timer); w.close(); res(r); } });
    w.on('error', () => { clearTimeout(timer); res(null); });
  });
  await wait(150);
  check('大屏：管理员能把广告撤下来，在线的人马上看到', removed?.ok === true && a.last('ad')?.ad === null);
  a.send({ t: 'ad.get' }); await wait(120);
  check('大屏：没人订的时候是空的', !!a.last('ad') && a.last('ad').ad === null);
  a.send({ t: 'ad.book', text: 'add me on WeChat abc12345' }); await wait(150);
  check('大屏：带联系方式的广告词订不上', a.last('err')?.msg?.includes('Ad text: ') && !a.last('ad.ok'));
  a.send({ t: 'ad.book', text: '  阿明奶茶   开业大吉  ' }); await wait(200);
  check('大屏：订上了，所有在线的人都收到', !!a.last('ad.ok') && b.last('ad')?.ad?.text === '阿明奶茶 开业大吉' && b.last('ad').ad.by === a.me.name);
  b.send({ t: 'ad.book', text: '小芳的摊' }); await wait(150);
  check('大屏：有人订着的时候别人订不了', b.last('err')?.msg?.includes('is booked by') && !b.last('ad.ok'));
  const late = client('晚来的人'); await late.ready; await wait(300);
  check('大屏：后上线的人一进来就看得到', late.last('welcome')?.ad?.text === '阿明奶茶 开业大吉');
  late.ws.close(); await wait(100);
  // 撤掉之后，刚订过的人马上再订会被拦；别人可以订
  await new Promise((res) => { const w = new WebSocket(URL); w.on('open', () => w.send(JSON.stringify({ t: 'admin', token: 'selftest-admin-token', op: 'delad' }))); w.on('message', () => { w.close(); res(); }); w.on('error', () => res()); });
  await wait(150);
  a.send({ t: 'ad.book', text: '阿明又来了' }); await wait(150);
  check('大屏：刚订过的人不能马上再订', a.last('err')?.msg?.includes('You booked not long ago'));
  b.send({ t: 'ad.book', text: '小芳的摊' }); await wait(200);
  check('大屏：空出来之后别人可以订', !!b.last('ad.ok') && a.last('ad')?.ad?.by === b.me.name);
}

{
  // 情侣和领证（测试服务器把门槛调低了：表白 5、求婚 8）
  const s3 = client('单身的路人'); await s3.ready; await wait(300);
  s3.send({ t: 'love.ask', to: a.me.id, kind: 'date' }); await wait(150);
  check('不是好友不能表白', s3.last('err')?.msg?.includes('Add them as a friend first'));
  a.send({ t: 'love.ask', to: b.me.id, kind: 'marry' }); await wait(150);
  check('不是情侣不能求婚', a.last('err')?.msg?.includes('your own partner'));
  a.send({ t: 'love.ask', to: b.me.id, kind: 'date' }); await wait(200);
  check('表白：对方收到，等回话的名单里有', b.last('love.ask')?.from?.id === a.me.id && b.last('social')?.love?.asks?.some((x) => x.from.id === a.me.id && x.kind === 'date'));
  b.send({ t: 'love.answer', from: a.me.id, yes: true }); await wait(250);
  check('对方答应：两边都成了情侣', a.last('social')?.love?.partner?.id === b.me.id && b.last('social')?.love?.partner?.id === a.me.id && a.last('love.update')?.kind === 'date' && !a.last('social').love.married);
  b.send({ t: 'love.answer', from: a.me.id, yes: true }); await wait(150);
  check('同一条表白不能答应两次', b.last('err')?.msg?.includes('expired'));
  a.send({ t: 'love.ask', to: b.me.id, kind: 'date' }); await wait(150);
  check('有对象了不能再表白', a.last('err')?.msg?.includes('already seeing someone'));
  b.send({ t: 'love.ask', to: a.me.id, kind: 'marry' }); await wait(200);
  a.send({ t: 'love.answer', from: b.me.id, yes: true }); await wait(250);
  check('求婚被答应：两边都是已领证', a.last('social')?.love?.married === true && b.last('social')?.love?.married === true && b.last('love.update')?.kind === 'marry');
  s3.send({ t: 'profile.get', id: a.me.id }); await wait(200);
  check('别人看主页能看到 TA 的另一半', s3.last('profile')?.love?.id === b.me.id && s3.last('profile').love.married === true);
  a.send({ t: 'love.end' }); await wait(250);
  check('分开：两边都恢复单身，对方收到通知', a.last('social')?.love?.partner === null && b.last('social')?.love?.partner === null && b.last('love.over')?.from?.id === a.me.id);
  a.send({ t: 'love.end' }); await wait(120);
  check('单身的时候分不了手', a.last('err')?.msg?.includes('single'));
  a.send({ t: 'love.ask', to: b.me.id, kind: 'date' }); await wait(150);
  b.send({ t: 'love.answer', from: a.me.id, yes: false }); await wait(200);
  check('被婉拒：发起的人收到回话，两边还是单身', a.last('love.no')?.from?.id === b.me.id && b.last('social')?.love?.partner === null && b.last('social').love.asks.length === 0);
  s3.ws.close(); await wait(100);
}

check('语音房：有人退出后名单更新', a.last('vroom')?.members?.length === 1 && b.last('vroom')?.id === '');
a.send({ t: 'vroom.join', id: 'nope' }); await wait(120);
check('不存在的语音房进不去', a.last('err')?.msg?.includes('No such room'));
a.send({ t: 'vroom.leave' }); await wait(120);
b.send({ t: 'group.leave', id: g.id }); await wait(150);
check('退群', (b.last('social')?.groups || []).every((x) => x.id !== g.id));
b.ws.close(); await wait(250);
check('好友下线通知', a.all('presence').some((p) => p.id === b.me.id && p.on === false));
a.ws.close();
// ── 管理后台：角色、每一类操作、操作日志、防猜口令 ──
{
  const OWNER = 'selftest-admin-token', MOD = 'selftest-mod-token-123';
  const adm = (msg, token = OWNER) => new Promise((res) => {
    const w = new WebSocket(URL); const timer = setTimeout(() => { try { w.close(); } catch { /* 已断开 */ } res(null); }, 1500);
    w.on('open', () => w.send(JSON.stringify({ t: 'admin', token, rid: 'r1', ...msg })));
    w.on('message', (d) => { const r = JSON.parse(d.toString()); if (r.t === 'admin') { clearTimeout(timer); w.close(); res(r); } });
    w.on('error', () => { clearTimeout(timer); res(null); });
  });
  const me = await adm({ op: 'whoami' }), mod = await adm({ op: 'whoami' }, MOD);
  check('后台：站长和管理员各用各的口令，回答里带名字、角色和请求编号', me?.role === 'owner' && me.name === 'Owner' && mod?.role === 'mod' && mod.name === '小王' && me.rid === 'r1');
  const denied = await Promise.all(['config.set', 'notice.all', 'words.set', 'backup', 'post.official'].map((op) => adm({ op, text: 'x', patch: {}, list: [] }, MOD)));
  check('后台：管理员做不了只有站长能做的事', denied.every((r) => r?.ok === false && r.msg.includes('site owner')));
  // 操作名用数组传进来：查表时会被当成字符串，查权限时却对不上——以前管理员能靠这个做站长的事
  const cfg0 = JSON.stringify((await adm({ op: 'stats' })).config);
  const sneaky = await Promise.all([['config.set'], ['camps'], ['words.set'], ['notice.all'], ['backup'], ['post.official'], { toString: 1 }, 5, null].map((op) => adm({ op, text: 'x', patch: { maintenance: true }, list: ['x'], kick: true }, MOD)));
  check('后台：操作名不是字符串的一律不认（管理员不能靠传数组越权）', sneaky.every((r) => r?.ok === false && r.msg === 'No such action') && JSON.stringify((await adm({ op: 'stats' })).config) === cfg0 && (await adm({ op: 'words' })).words.length === 0 && (await adm({ op: 'notices' })).list.length === 0);
  const odd = await Promise.all([[OWNER], { toString: 1 }].map((token) => adm({ op: 'whoami' }, token)));
  check('后台：口令不是字符串的不认，服务器也不出错', odd.every((r) => r === null) && (await adm({ op: 'whoami' }))?.role === 'owner');
  const hidden = await Promise.all(['config', 'words', 'backups'].map((op) => adm({ op }, MOD)));
  check('后台：敏感词表、运营开关、备份清单不给管理员看', hidden.every((r) => r?.ok === false && r.msg.includes('site owner')));

  const p1 = client('后台测试甲'), p2 = client('后台测试乙'); await Promise.all([p1.ready, p2.ready]); await wait(300);
  const found = await adm({ op: 'users', q: '后台测试' }, MOD);
  p1.send({t:'state',scene:'street:cbd',at:'p.cbd.sp_cbd.0',entry:'auto'});
  p1.send({t:'activity.play',kind:'task',key:'daily:work',phase:'assigned',gameDay:2,matchId:'spoof'});
  p1.send({t:'state',scene:'street:cbd',at:'p.cbd.sp_cbd.0',entry:'venue'});
  p1.send({t:'activity.play',kind:'sport',key:'sport:cycling',phase:'finish',score:71,at:'not a place',time:1,source:'server',text:'not retained'});
  p1.send({t:'activity.play',kind:'game',key:'mp:ttt',phase:'play'});
  p1.send({t:'state',scene:'map'});
  await wait(150);
  const journal = await adm({op:'activity',user:p1.me.id});
  check('Activity preserves first venue entry source and a live map visit',journal?.visits?.length===2 && journal.visits[0].end===null && journal.visits[1].entry==='auto' && journal.visits[1].end>=journal.visits[1].start);
  const play = journal?.plays?.[0];
  check('Activity trusts server time and room, limits fields and rejects spoofed multiplayer events',journal?.plays?.length===2 && play?.at==='p.cbd.sp_cbd.0' && play.time>1 && play.score===71 && play.source==='client' && !('text' in play));
  const row = (await adm({op:'users',q:p1.me.no}))?.list?.[0];
  const playerDetail = await adm({op:'user',user:p1.me.id});
  check('Owner can see current place and recent task/game in player directory and details',row?.location?.scene==='map' && row.recentTask?.gameDay===2 && !('matchId' in row.recentTask) && row.recentGame?.key===play.key && playerDetail?.user?.recentTask?.key==='daily:work');
  const modDetail = await adm({op:'user',user:p1.me.id},MOD);
  check('Moderators cannot retrieve activity or location history',(await adm({op:'activity',user:p1.me.id},MOD))?.ok===false && [...found.list,modDetail.user].every(x=>!['location','recentTask','recentGame'].some(k=>k in x)) && !modDetail.save?.progress);
  const played = await adm({op:'activity',user:a.me.id});
  const boardEvents = played?.plays?.filter(p=>p.key==='mp:gomoku' && p.source==='server' && p.matchId===gm.id);
  check('One selection and one first play per multiplayer board, phone invite codes stay private',boardEvents?.map(p=>p.phase).join(',')==='play,selected' && played.plays.some(p=>p.key==='mp:ttt' && p.phase==='play' && p.matchId.startsWith('mini-')));
  p1.send({t:'state',scene:'map',privateLot:0}); await wait(100);
  const locationFor = async token => (await adm({op:'presence'},token))?.players?.find(x=>x.id===p1.me.id);
  check('Private map lots are visible only in owner presence',(await locationFor(OWNER))?.at==='h.0' && (await locationFor(MOD))?.at==='');
  p1.send({t:'state',scene:'map',privateLot:-1}); await wait(100);
  check('Invalid private lot does not create a fictitious room',(await locationFor(OWNER))?.at==='');
  check('后台：按名字搜玩家', found?.total === 2 && found.list.every((u) => u.online === true && /^\d{8}$/.test(u.no)));
  check('后台：只看在线的、按注册时间排', (await adm({ op: 'users', filter: 'online', sort: 'created', limit: 5 }))?.list?.length >= 2);

  // 举报 → 列表里有编号和状态 → 标记处理
  p1.send({ t: 'report', id: p2.me.id, reason: '刷屏\u001b[31m', ref: '一直发广告\n‮还换行\u0007' }); await wait(200);
  const open = await adm({ op: 'reports', status: 'open' }, MOD); const rep = open?.list?.find((r) => r.target === p2.me.id);
  check('后台：举报带编号、状态和被举报人现在的情况', !!rep?.id && rep.status === 'open' && rep.by === '后台测试甲' && rep.targetState?.id === p2.me.id);
  check('后台：举报里夹的控制字符存进去之前就去掉了（它们会原样显示在后台和命令行里）', rep?.reason === '刷屏 [31m' && rep.ref === '一直发广告 还换行');
  const done = await adm({ op: 'report.done', id: rep.id, note: '已警告', all: true }, MOD);
  const after = await adm({ op: 'reports', status: 'done' });
  check('后台：处理举报会记下谁处理的、备注是什么', done?.done >= 1 && after.list.some((r) => r.id === rep.id && r.handledBy === '小王' && r.note === '已警告'));
  check('后台：处理过的举报可以重新打开', (await adm({ op: 'report.reopen', id: rep.id }, MOD))?.reopened === true && (await adm({ op: 'reports', status: 'open' })).list.some((r) => r.id === rep.id));

  // 内容：列表、删评论、官方帖
  p2.send({ t: 'feed.post', app: 'red', text: '后台测试的一条动态' }); await wait(200);
  const posts = await adm({ op: 'posts', q: '后台测试的一条' }); const post = posts?.list?.[0];
  p1.send({ t: 'feed.comment', id: post.id, text: '这条评论要被删' }); await wait(200);
  const detail = await adm({ op: 'post', post: post.id }); const cm = detail?.commentList?.[0];
  check('后台：按内容搜动态、看评论', posts.total === 1 && post.name === '后台测试乙' && cm?.text === '这条评论要被删');
  check('后台：评论变了就不删（防止删错）', (await adm({ op: 'delcomment', post: post.id, i: 0, at: 1 }, MOD))?.ok === false);
  check('后台：删评论', (await adm({ op: 'delcomment', post: post.id, i: cm.i, at: cm.t }, MOD))?.deleted === true && (await adm({ op: 'post', post: post.id })).commentList.length === 0);
  const off = await adm({ op: 'post.official', app: 'red', text: '官方：周末全城大屏免费', tag: 'notice' });
  p1.send({ t: 'feed.list', app: 'red' }); await wait(200);
  check('后台：站长发的官方帖所有人都看得到', off?.post?.official === true && (p1.last('feed')?.list || []).some((x) => x.id === off.post.id && x.official));
  check('后台：官方帖只有站长能删', (await adm({ op: 'delpost', post: off.post.id }, MOD))?.ok === false && (await adm({ op: 'posts', app: 'official', q: '周末全城大屏' })).list.some((x) => x.id === off.post.id));

  // 公告：在线的当场收到，后来上线的在欢迎消息里拿到，删掉以后新上线的就没有了
  const nt = await adm({ op: 'notice.all', text: '今晚十二点停机维护半小时', hours: 2 }); await wait(200);
  check('后台：全服公告当场送到在线的人', nt?.ok && p1.last('notice')?.notice?.text === '今晚十二点停机维护半小时' && nt.reached >= 2);
  const p3 = client('后台测试丙'); await p3.ready; await wait(300);
  check('后台：后来上线的人也能看到还没过期的公告', p3.last('welcome')?.notice?.id === nt.notice.id);
  await adm({ op: 'notice.del', id: nt.notice.id });
  const p4 = client('后台测试丁'); await p4.ready; await wait(300);
  check('后台：公告删掉以后不再发给新上线的人', !p4.last('welcome')?.notice);
  // 给一个人留话：不在线就存着，上线时送到
  p4.ws.close(); await wait(250);
  const left = await adm({ op: 'notice.user', user: p4.me.id, text: '你的名字不合适，请改一下' }, MOD);
  const p4b = new WebSocket(URL); const got4 = []; p4b.on('message', (d) => got4.push(JSON.parse(d.toString())));
  await new Promise((res) => p4b.on('open', res)); p4b.send(JSON.stringify({ t: 'hello', id: p4.me.id, secret: p4.secret })); await wait(400);
  check('后台：给不在线的人留的话，等他上线时送到', left?.sent === 'inbox' && got4.some((m) => m.t === 'notice' && m.notice.personal && m.notice.text.includes('名字不合适')));
  p4b.close();

  // 改名
  const rn = await adm({ op: 'rename', user: p3.me.id }, MOD); await wait(150);
  check('后台：不合适的名字改回默认，本人收到说明', rn?.user?.name === 'Newcomer' + p3.me.no.slice(-4) && p3.last('notice')?.notice?.text?.includes('nickname'));
  // 客户端每次登录都会把本机存的名字再报一遍：被改掉的名字不能就这么改回去
  p3.send({ t: 'profile', name: p3.name, look: 3 }); await wait(200);
  const me1 = p3.last('me');
  check('后台：被改掉的名字不能原样改回去，客户端会被告知', me1?.me?.name === 'Newcomer' + p3.me.no.slice(-4) && me1.nameFixed === true && (await adm({ op: 'user', user: p3.me.id })).user.name === 'Newcomer' + p3.me.no.slice(-4));
  p3.send({ t: 'profile', name: '改过自新' }); await wait(200);
  check('后台：换一个新名字可以', p3.last('me')?.me?.name === '改过自新' && !p3.last('me').nameFixed);

  // 敏感词
  await adm({ op: 'words.set', list: ['代练上分', '  ', '代练上分', '超长'.repeat(20)] });
  const n0 = p1.all('err').length; p1.send({ t: 'feed.post', app: 'red', text: '专业代 练 上 分，价格好说' }); await wait(200);
  check('后台：新加的敏感词马上生效（中间加空格也拦）', (await adm({ op: 'words' }))?.words?.length === 2 && p1.all('err').length === n0 + 1);
  await adm({ op: 'words.set', list: [] }); p1.send({ t: 'feed.post', app: 'red', text: '专业代练上分是什么意思' }); await wait(200);
  check('后台：去掉敏感词以后恢复正常', p1.all('err').length === n0 + 1);

  // 运营开关
  await adm({ op: 'config.set', patch: { noNewUsers: true, adOff: true } });
  const p5 = client('不该注册上'); await p5.ready; await wait(300);
  p1.send({ t: 'ad.book', text: '我想上大屏' }); await wait(200);
  check('后台：关掉新注册、关掉大屏', !p5.me && p5.last('err')?.msg?.includes('New sign-ups') && p1.last('err')?.msg?.includes('isn\'t taking new ads'));
  try { p5.ws.close(); } catch { /* 已断开 */ }
  let kicked = false; p1.ws.on('close', (code) => { kicked = code === 4010; });
  const mt = await adm({ op: 'config.set', patch: { noNewUsers: false, adOff: false, maintenance: true, maintenanceMsg: '升级中，十分钟后回来' }, kick: true }); await wait(300);
  const p6 = new WebSocket(URL); const got6 = []; p6.on('message', (d) => got6.push(JSON.parse(d.toString()))); let code6 = 0; p6.on('close', (c) => { code6 = c; });
  await new Promise((res) => p6.on('open', res)); p6.send(JSON.stringify({ t: 'hello', id: p2.me.id, secret: p2.secret })); await wait(400);
  check('后台：维护模式把在线的人请下线，谁也登不上，但后台照常能用', mt?.kicked >= 2 && kicked && code6 === 4010 && got6.some((m) => m.t === 'err' && m.msg.includes('升级中')) && (await adm({ op: 'stats' }))?.config?.maintenance === true);
  await adm({ op: 'config.set', patch: { maintenance: false } });
  const p2b = new WebSocket(URL); const got2 = []; p2b.on('message', (d) => got2.push(JSON.parse(d.toString())));
  await new Promise((res) => p2b.on('open', res)); p2b.send(JSON.stringify({ t: 'hello', id: p2.me.id, secret: p2.secret })); await wait(400);
  check('后台：维护结束后恢复登录', got2.some((m) => m.t === 'welcome'));
  // 开维护但不请人下线：留在线上的人什么都做不了，只收到“维护中”的提示
  const mt2 = await adm({ op: 'config.set', patch: { maintenance: true } });
  p2b.send(JSON.stringify({ t: 'room', room: 'world', text: '维护的时候还想说话' })); await wait(200);
  const told = got2.some((m) => m.t === 'err' && m.code === 'maintenance' && m.msg.includes('升级中'));
  await adm({ op: 'config.set', patch: { maintenance: false } });
  p2b.send(JSON.stringify({ t: 'room.history', room: 'world' })); await wait(200);
  const hist = [...got2].reverse().find((m) => m.t === 'room.history');
  check('后台：开维护但不请人下线的话，留在线上的人也改不了数据', mt2?.ok === true && mt2.kicked === 0 && told && !!hist && !hist.list.some((x) => x.text === '维护的时候还想说话'));

  // 删账号：要输对枫信号；删完之后人、动态、好友关系都没了
  const p1b = new WebSocket(URL); const got1 = []; p1b.on('message', (d) => got1.push(JSON.parse(d.toString())));
  await new Promise((res) => p1b.on('open', res)); p1b.send(JSON.stringify({ t: 'hello', id: p1.me.id, secret: p1.secret })); await wait(300);
  p1b.send(JSON.stringify({t:'dm',to:p2.me.id,text:'Meet at the cafe?'})); p2b.send(JSON.stringify({t:'dm',to:p1.me.id,text:'See you there.'})); await wait(150);
  p1b.send(JSON.stringify({ t: 'friend.add', id: p2.me.id, hi: '加个好友' })); await wait(150); p2b.send(JSON.stringify({ t: 'friend.accept', id: p1.me.id })); await wait(200);
  // 他正在语音房里、有一盘没下完的棋、在聊天室说过话：这些只在内存里或者别的表里，删号时也要清干净
  p2b.send(JSON.stringify({ t: 'vroom.join', id: 'night' })); p1b.send(JSON.stringify({ t: 'vroom.join', id: 'night' })); await wait(150);
  p1b.send(JSON.stringify({ t: 'game.invite', to: p2.me.id })); p2b.send(JSON.stringify({ t: 'room', room: 'world', text: '我马上要被删号了' })); await wait(250);
  const setUp = got1.some((m) => m.t === 'vroom' && m.id === 'night' && m.members.some((x) => x.id === p2.me.id)) && got1.some((m) => m.t === 'game.state' && m.game.b.id === p2.me.id && !m.game.winner) && got1.some((m) => m.t === 'room' && m.msg.uid === p2.me.id);
  check('后台：删账号只有站长能做，而且要输对枫信号', (await adm({ op: 'deluser', user: p2.me.id, confirm: p2.me.no }, MOD))?.ok === false && (await adm({ op: 'deluser', user: p2.me.id, confirm: '00000000' }))?.ok === false);
  const gone = await adm({ op: 'deluser', user: p2.me.id, confirm: p2.me.no }); await wait(300);
  p1b.send(JSON.stringify({ t: 'feed.list', app: 'red' })); await wait(200);
  const social = [...got1].reverse().find((m) => m.t === 'social'), feed = [...got1].reverse().find((m) => m.t === 'feed');
  p1b.send(JSON.stringify({ t: 'friend.find', q: p2.me.no })); await wait(200);
  check('后台：删掉的账号查不到了，他的动态和好友关系一起清掉', gone?.deleted === p2.me.id && (await adm({ op: 'user', user: p2.me.id }))?.ok === false && !(feed?.list || []).some((x) => x.uid === p2.me.id) && ![...got1].reverse().find((m) => m.t === 'friend.found')?.list?.length);
  p1b.send(JSON.stringify({ t: 'vroom.leave' })); p1b.send(JSON.stringify({ t: 'game.list' })); p1b.send(JSON.stringify({ t: 'room.history', room: 'world' })); await wait(300);
  const lastOf = (t, ok = () => true) => [...got1].reverse().find((m) => m.t === t && ok(m));
  check('后台：删号以后好友那边的名单当场更新，不用等重新登录', got1.some((m) => m.t === 'social' && m.friends.some((x) => x.id === p2.me.id)) && !!social && social.friends.every((x) => x.id !== p2.me.id));
  check('后台：删号以后语音房、棋局、聊天室里也不再留着他，别人退出语音房时服务器不出错', setUp
    && lastOf('vroom', (m) => m.id === 'night')?.members.map((x) => x.id).join() === p1.me.id && got1.some((m) => m.t === 'game.state' && m.game.b.id === p2.me.id && m.game.winner === 1)
    && lastOf('game.list')?.list.length === 0 && !!lastOf('room.history') && !lastOf('room.history').list.some((x) => x.uid === p2.me.id) && (await adm({ op: 'whoami' }))?.ok === true,
    setUp ? '' : '（准备工作没做成）');

  // ── 商业广告：投放的保存校验、发给玩家的内容、曝光和点击计数 ──
  {
    const H = 3600e3, t0 = Date.now();
    const base = { adv: '阿明奶茶', contact: '王老板 测试用', cat: 'Food & Drink', title: '第二杯半价', sub: '老街区巷口 · 天天营业', detail: '凭游戏截图到店，第二杯半价。', url: '', bg: '#e60012', fg: '#ffffff', slots: ['map.civic', 'street.village', 'feed', 'no.such.slot'], start: t0 - H, end: t0 + 24 * H, price: 800, paid: false, status: 'on' };
    check('广告：管理员看不了也改不了投放（里面有价钱和商家的联系方式）', (await adm({ op: 'camps' }, MOD))?.ok === false && (await adm({ op: 'camp.save', camp: base }, MOD))?.ok === false);
    const bad = await Promise.all([
      { ...base, adv: '' }, { ...base, title: ' ' }, { ...base, bg: 'red' }, { ...base, fg: '#E60012' }, { ...base, slots: ['no.such.slot'] }, { ...base, end: t0 - 2 * H },
      { ...base, url: 'http://example.com' }, { ...base, url: 'https://exa mple.com' }, { ...base, price: -1 }, { ...base, price: 'abc' }, { ...base, title: 'Online Casino Night' }, { ...base, end: t0 + 500 * 24 * H }, null, 'x',
    ].map((camp) => adm({ op: 'camp.save', camp })));
    check('广告：内容不对的投放存不进去，而且每一种都说明了原因', bad.every((r) => r?.ok === false && r.msg.length > 3), bad.map((r) => (r?.ok ? 'OK?!' : '')).join(''));

    const q1 = client('广告测试甲'), q2 = client('广告测试乙'); await Promise.all([q1.ready, q2.ready]); await wait(300);
    const made = await adm({ op: 'camp.save', camp: base }); await wait(200); const cid = made?.camp?.id;
    check('广告：存进去的投放去掉了不存在的广告位，状态是“正在投”', made?.ok && made.camp.slots.join() === 'map.civic,street.village,feed' && made.camp.state === 'live' && made.camp.by === 'Owner');
    const pushed = q1.last('promos')?.list?.find((p) => p.id === cid);
    check('广告：新投放马上推给在线的人，而且不带价钱、联系方式和统计', !!pushed && pushed.title === '第二杯半价' && pushed.bg === '#e60012' && !('price' in pushed) && !('contact' in pushed) && !('stat' in pushed) && !('paid' in pushed));
    const q3 = client('广告测试丙'); await q3.ready; await wait(300);
    check('广告：后来上线的人在欢迎消息里拿到正在投的广告', q3.last('welcome')?.promos?.list?.some((p) => p.id === cid));

    for (let i = 0; i < 3; i++) q1.send({ t: 'promo.seen', id: cid, slot: 'map.civic' });
    q2.send({ t: 'promo.seen', id: cid, slot: 'feed' }); q2.send({ t: 'promo.seen', id: cid, slot: 'map.bay' }); q2.send({ t: 'promo.seen', id: 'nope', slot: 'feed' }); q2.send({ t: 'promo.seen', id: cid, slot: 5 });
    q1.send({ t: 'promo.click', id: cid }); await wait(300);
    let c = (await adm({ op: 'camps' })).list.find((x) => x.id === cid);
    check('广告：曝光按次数记、看到的人按人头记；投放里没有的广告位、不存在的广告不算', c.views === 4 && c.uniq === 2 && c.clicks === 1 && c.today.join() === '4,2,1', `${c.views}/${c.uniq}/${c.clicks}`);
    for (let i = 0; i < 60; i++) q3.send({ t: 'promo.seen', id: cid, slot: 'street.village' }); for (let i = 0; i < 20; i++) q3.send({ t: 'promo.click', id: cid }); await wait(400);
    c = (await adm({ op: 'camps' })).list.find((x) => x.id === cid);
    check('广告：同一个人一天里对同一条广告最多算 30 次曝光、10 次点击（防刷）', c.views === 34 && c.uniq === 3 && c.clicks === 11, `${c.views}/${c.uniq}/${c.clicks}`);

    const n0 = q1.all('promos').length; await adm({ op: 'camp.toggle', id: cid, on: false }); await wait(200);
    q1.send({ t: 'promo.seen', id: cid, slot: 'map.civic' }); await wait(150);
    c = (await adm({ op: 'camps' })).list.find((x) => x.id === cid);
    check('广告：暂停以后马上从玩家那里撤下，也不再计数', q1.all('promos').length === n0 + 1 && !q1.last('promos').list.some((p) => p.id === cid) && c.state === 'off' && c.views === 34);
    await adm({ op: 'camp.toggle', id: cid, on: true }); await wait(150);
    const soon = await adm({ op: 'camp.save', camp: { ...base, adv: '还没开始的', start: t0 + 2 * H, end: t0 + 5 * H } });
    const old = await adm({ op: 'camp.save', camp: { ...base, adv: '已经到期的', start: t0 - 5 * H, end: t0 - 2 * H } }); await wait(200);
    const now1 = q1.last('promos').list.map((p) => p.adv);
    check('广告：还没到开始时间的、已经到期的都不会发给玩家', soon.camp.state === 'soon' && old.camp.state === 'ended' && now1.includes('阿明奶茶') && !now1.includes('还没开始的') && !now1.includes('已经到期的'));

    const edit = await adm({ op: 'camp.save', camp: { ...base, id: cid, price: 1000.456, paid: true, title: '全场八折' } }); await wait(200);
    const tot = (await adm({ op: 'camps' })).totals;
    check('广告：改内容不丢统计；合同额、已收、未收算得对', edit.camp.views === 34 && edit.camp.price === 1000.46 && q1.last('promos').list.find((p) => p.id === cid)?.title === '全场八折' && tot.booked === 2600.46 && tot.paid === 1000.46 && tot.unpaid === 1600 && tot.live === 1 && tot.count === 3, JSON.stringify(tot));
    check('广告：改一条不存在的投放会明确失败', (await adm({ op: 'camp.save', camp: { ...base, id: 'nope' } }))?.ok === false && (await adm({ op: 'camp.del', id: 'nope' }))?.ok === false);
    await adm({ op: 'config.set', patch: { adContact: '广告合作请联系运营（测试）' } }); await wait(200);
    check('广告：空广告牌上的招租联系方式改了以后马上推给玩家', q1.last('promos')?.contact === '广告合作请联系运营（测试）');
    for (const id of [cid, soon.camp.id, old.camp.id]) await adm({ op: 'camp.del', id }); await adm({ op: 'config.set', patch: { adContact: '' } }); await wait(200);
    check('广告：删掉以后玩家那里没有了，后台也没有了', q1.last('promos').list.length === 0 && (await adm({ op: 'camps' })).list.length === 0);
    for (const q of [q1, q2, q3]) { try { q.ws.close(); } catch { /* 已断开 */ } }
  }

  // 备份、统计、日志
  const bk = await adm({ op: 'backup' });
  check('后台：手动备份会生成一个带时间的文件', /^db-\d{8}-\d{6}\.json$/.test(bk?.file || '') && bk.size > 100 && (await adm({ op: 'backups' }))?.list?.some((x) => x.file === bk.file));
  const st = await adm({ op: 'stats' }); const today = st?.days?.[st.days.length - 1];
  check('后台：总览里有今天的新注册、活跃、发帖、举报和最高在线', today?.new >= 4 && today.active >= 4 && today.posts >= 1 && today.reports >= 1 && st.server.uptime >= 0 && st.openReports >= 1);
  const au = await adm({ op: 'audit', limit: 100 });
  check('后台：改动数据的操作都进了日志（谁、做了什么），看数据的不记', ['deluser', 'backup', 'config.set', 'words.set', 'rename', 'notice.all', 'report.done', 'delcomment', 'post.official', 'camp.save', 'camp.toggle', 'camp.del'].every((op) => au.list.some((x) => x.op === op)) && au.list.some((x) => x.by === '小王' && x.role === 'mod') && !au.list.some((x) => x.op === 'stats' || x.op === 'users'));
  check('后台：没有清空日志的操作', (await adm({ op: 'audit.clear' }))?.ok === false && (await adm({ op: 'audit' })).total >= au.total);
  const auMod = await adm({ op: 'audit', limit: 100 }, MOD);
  check('后台：站长做的事（改开关、广告投放的价钱……）不出现在管理员看到的日志里', auMod?.list?.length > 0 && auMod.total < au.total && auMod.list.some((x) => x.op === 'rename') && !auMod.list.some((x) => ['config.set', 'words.set', 'camp.save', 'camp.del', 'camp.toggle', 'backup', 'deluser', 'notice.all', 'post.official'].includes(x.op)));
  if (process.env.DATA_DIR) {
    // 日志还要一行一行写进 audit.log：后台里只留最近 3000 条，这个文件只加不删
    const { readFileSync } = await import('node:fs'); const { join } = await import('node:path'); await wait(300);
    let lines = []; try { lines = readFileSync(join(process.env.DATA_DIR, 'audit.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)); } catch { /* 没有这个文件：下面的检查会报出来 */ }
    check('后台：操作日志同时写进 audit.log（只加不删）', lines.length >= au.total && lines.some((x) => x.op === 'deluser' && x.by === 'Owner') && lines.every((x) => typeof x.t === 'number' && typeof x.op === 'string'));
  }

  // 管理员改动数据的操作有频率上限（用另一个管理员的口令测，免得影响前面的检查）。上限按 10 分钟一格算：快到整格了就等过去再测
  if (600000 - (Date.now() % 600000) < 12000) await wait(12500);
  const LI = 'selftest-mod-token-456';
  const notes = []; for (let i = 0; i < 6; i++) notes.push(await adm({ op: 'notice.user', user: p1.me.id, text: '第 ' + (i + 1) + ' 条留言' }, LI));
  check('后台：管理员给玩家留言有上限（不能拿它当全服广播用）', notes.slice(0, 5).every((r) => r?.ok) && notes[5]?.ok === false && notes[5].msg.includes('Too many actions'));
  const many = []; for (let i = 0; i < 26; i++) many.push(await adm({ op: 'unmute', user: p1.me.id }, LI));
  check('后台：管理员改动数据的操作有上限（刷不掉日志）；看数据不受限，站长不受限', many.filter((r) => r?.ok).length === 24 && many[24]?.ok === false && many[25]?.msg?.includes('Too many actions')
    && (await adm({ op: 'users', limit: 1 }, LI))?.ok === true && (await adm({ op: 'unmute', user: p1.me.id }))?.ok === true, `成功 ${many.filter((r) => r?.ok).length} 次`);
  for (const w of [p1b, p2b]) { try { w.close(); } catch { /* 已断开 */ } } for (const c of [p1, p3]) { try { c.ws.close(); } catch { /* 已断开 */ } }

  // 防猜口令（放在最后：锁住之后，这个地址的新连接用对的口令也进不去）
  const keep = new WebSocket(URL); const kept = []; keep.on('message', (d) => kept.push(JSON.parse(d.toString())));
  await new Promise((res) => keep.on('open', res)); keep.send(JSON.stringify({ t: 'admin', token: OWNER, op: 'whoami', rid: 'k1' })); await wait(200);
  // 每错一次，中间夹一次用管理员口令的成功登录：成功不能把错误次数清零，不然拿着管理员的口令就能不限次数地猜站长的口令
  let locked = false;
  for (let i = 0; i < 7 && !locked; i++) {
    const w = new WebSocket(URL); await new Promise((res) => w.on('open', res)); w.send(JSON.stringify({ t: 'admin', token: `guess-number-${i}-xxxxxxxx`, op: 'stats' })); await wait(80); try { w.close(); } catch { /* 已断开 */ }
    locked = (await adm({ op: 'whoami' }, MOD)) === null;
  }
  check('后台：输错口令的次数不会因为中间登录成功过就清零；次数到了锁住，期间新连接用对的口令也不理', locked && (await adm({ op: 'whoami' })) === null);
  keep.send(JSON.stringify({ t: 'admin', token: OWNER, op: 'whoami', rid: 'k2' })); await wait(250);
  check('后台：锁住的时候，已经登录的那条连接照常能用（别人乱输口令，踢不掉正在干活的人）', kept.some((m) => m.rid === 'k1' && m.ok) && kept.some((m) => m.rid === 'k2' && m.ok && m.role === 'owner'));
  keep.send(JSON.stringify({ t: 'admin', token: 'guess-on-a-logged-in-connection', op: 'whoami', rid: 'k3' })); await wait(200);
  check('后台：已经登录的连接换成错的口令，照样不认', !kept.some((m) => m.rid === 'k3'));
  try { keep.close(); } catch { /* 已断开 */ }
}
console.log(failed ? `\n${failed} 项失败` : '\n全部通过');
process.exit(failed ? 1 : 0);
