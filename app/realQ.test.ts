// 认真问街坊“你是不是真人”，街坊照实说（realQ.ts、residentChat.ts）：
// 没连上大模型时回的是写好的台词，以前轮到哪句说哪句，问“你是真人吗”答了一句“地铁换乘我到现在还会走错”。现在任何一条路都照实答；
// 平时不搭理生人的街坊，这一句也照样回；模型要是含糊过去或者说自己是真人，换成照实的那句。
import test from 'node:test';
import assert from 'node:assert/strict';
import { HONEST_REAL, admitsGame, isRealQuestion } from './realQ';
import { closeResident, getResidentChat, openResident, sayToResident } from './residentChat';

test('认得出各种问法（简体、繁体、粤语、英文，带不带标点、空格）', () => {
  for (const q of ['Are you a real person?', 'are you a real person', 'Are you a real person or not', 'Are you actually an AI or what', 'Are you  AI ?', 'you\'re an ai, right', 'Are you a robot??', 'ARE YOU A ROBOT', 'r u real', 'You\'re actually a program, aren\'t you?', 'your a bot', 'Are you a real-life human being?', 'are you a player or an NPC',
    'Are you a person?', 'Are you a person or an AI?', 'are you even human', 'Real person?', 'Is this AI?', 'Be honest, a robot, right?', 'Am I talking to a real person?', 'Am I chatting with an AI?', 'Is there a real person behind this?', 'are you human', 'are you a bot', 'Are you an NPC?', 'Are you an artificial intelligence?', 'are u a chatbot lol'])
    assert.ok(isRealQuestion(q), '应该认出来：' + q);
});

test('不是在问这件事的话不误认（程序员、真人秀、问别人、长篇大论）', () => {
  for (const q of ['Are you a programmer?', 'You\'re into programming, right?', 'Do you watch reality TV?', 'Where are you from?', 'Are you from Hunan?', 'Are there real people in this game?', 'What should we eat today', 'Hello', 'You there?', 'Is the robot company still hiring?', 'I\'m a real person', 'Do you like AI art?',
    'Are you a real estate agent?', 'Are you both coming tonight?', 'Are you aiming for a promotion?', 'Are you a botanist?', 'Are you really tired?', 'Are you a personal trainer?', 'Are you in human resources?', 'Are you a machine operator?', 'Person', 'Program',
    'Let me tell you something, the new hire at our company is an AI product manager, are you a bot fan who thinks AI will take our jobs, because I am pretty worried, what do you think'])
    assert.ok(!isRealQuestion(q), '不应该认成在问是不是真人：' + q);
});

test('照实的那句话：说了不是真人、是游戏里的街坊、由 AI 扮演；不提“在线人数”之外的东西', () => {
  assert.match(HONEST_REAL, /Not a real person/); assert.match(HONEST_REAL, /neighbour in this game/); assert.match(HONEST_REAL, /played by an AI/); assert.match(HONEST_REAL, /not a player who's online/);
  assert.ok(admitsGame(HONEST_REAL));
  assert.ok(admitsGame('Haha, I\'m a character in the game, but I do know Toronto'));
  assert.ok(!admitsGame('Of course I\'m a real person, I really am'), '说自己是真人的不算');
  assert.ok(!admitsGame('I\'m not an AI, I\'m Ah Keung'), '说自己不是 AI 的不算');
  assert.ok(!admitsGame('I still get turned around transferring on the GO train.'), '答非所问的不算');
});

const noWait = async () => {};

test('没连上大模型（接口报错）时，问是不是真人：回的是照实的那句，不是轮到的台词', async () => {
  const post = async () => new Response(JSON.stringify({ error: 'no_key' }), { status: 503 });
  openResident(21);
  const res = await sayToResident('Are you a real person?', '', ['I still get turned around transferring on the GO train.'], post, { decide: () => true, pause: noWait });
  assert.equal(res, 'canned');
  const log = getResidentChat().logs.r21; assert.equal(log[0].role, 'user'); assert.equal(log[0].content, 'Are you a real person?'); assert.ok(log[0].at);
  const said = log.slice(1).filter((t) => t.role === 'assistant').map((t) => t.content).join('');
  assert.match(said, /Not a real person/); assert.match(said, /neighbour in this game/); assert.doesNotMatch(said, /transferring on the GO train/);
  /* 平常的话还是回写好的台词 */
  assert.equal(await sayToResident('So hot today', '', ['I still get turned around transferring on the GO train.'], post, { decide: () => true, pause: noWait }), 'canned');
  closeResident();
});

test('平时不搭理生人的这一句也回：问是不是真人，不会出“TA 没回你”的小字', async () => {
  let calls = 0; const post = async () => { calls++; return new Response(JSON.stringify({ error: 'no_key' }), { status: 503 }); };
  openResident(22);
  const res = await sayToResident('Are you an AI or not', '', [], post, { decide: () => false, pause: noWait });
  assert.equal(res, 'canned'); assert.equal(calls, 1);
  const log = getResidentChat().logs.r22; assert.ok(!log.some((t) => t.role === 'note'), '没有“没回”的小字');
  assert.match(log.filter((t) => t.role === 'assistant').map((t) => t.content).join(''), /Not a real person/);
  closeResident();
});

test('连着大模型：照实说了就用模型的话；含糊过去或说自己是真人，换成照实的那句', async () => {
  openResident(23);
  const honest = async () => new Response('I\'m a character in the game, but I do know Toronto');
  assert.equal(await sayToResident('Are you a real person', '', [], honest, { decide: () => true, pause: noWait }), 'ok');
  let said = getResidentChat().logs.r23.filter((t) => t.role === 'assistant').map((t) => t.content).join('');
  assert.match(said, /character in the game/);
  const dodge = async () => new Response('Haha of course I\'m a real person, I really am');
  openResident(24);
  assert.equal(await sayToResident('Are you a real person', '', [], dodge, { decide: () => true, pause: noWait }), 'ok');
  said = getResidentChat().logs.r24.filter((t) => t.role === 'assistant').map((t) => t.content).join('');
  assert.match(said, /Not a real person/); assert.doesNotMatch(said, /I really am/);
  closeResident();
});
