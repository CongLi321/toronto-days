// 文字检查的测试：该拦的拦住，正常聊多伦多生活的话不要误伤。运行：npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkText } from '../server/moderation.mjs';

const ok = (t: string, strict = false) => checkText(t, { strict }).ok;
/** 零宽空格（看不见的字符，写成代码免得源文件里藏着看不见的东西） */
const ZW = String.fromCharCode(0x200b);

test('正常聊天不误伤：游戏里本来就有的说法都能发', () => {
  for (const t of ['Went to City Hall for my permit today, waited two hours', 'All-nighter at the internet cafe for eight bucks, slept on the keyboard', 'Buddy, have you eaten yet?', 'Rent went up five hundred again, are you kidding me', 'Working late till ten tonight, see you on the last GO train',
    'I bought a lot of 6ix Tech and it hit limit-down today', 'Woodbine Beach this weekend, leaving at seven a.m.', 'Grab me a bottle of water from the convenience store', 'Day 3, cash 520', 'Picking up stock at Pacific Mall, give me a deal', '今天去市政厅办证，排了两个钟']) {
    assert.ok(ok(t, true), `被误拦：${t}`);
  }
});

test('违规买卖和引流的内容被拦', () => {
  for (const t of ['Come play Baccarat, guaranteed wins', 'Crystal meth for sale', 'Fake invoices, message me', 'Fake ID, same-day pickup', 'easycashjoinourgroup', 'Easy cash - join our group', 'Outcall service tonight?', 'GAMBLING']) assert.ok(!ok(t), `没拦住：${t}`);
});

test('用空格、点、零宽字符拆开的违规词照样拦', () => {
  assert.ok(!ok('gam bling')); assert.ok(!ok('Gam.bling')); assert.ok(!ok('gam' + ZW + 'bling')); assert.ok(!ok('bac-ca-rat'));
});

test('公开场合不能留联系方式和链接；私聊可以', () => {
  for (const t of ['add me on WeChat abc123', 'vx: toronto888', 'call 416 555 0138', 'what is your QQ ID', 'check this out www.example.com', 'http://a.cn/x']) {
    assert.ok(!ok(t, true), `公开场合没拦住：${t}`); assert.ok(ok(t, false), `私聊不该拦：${t}`);
  }
});

test('公开场合可以报自己的枫信号（8 位），但不能借这个名头留手机号', () => {
  assert.ok(ok('Add me as a friend, my MapleChat ID 73821578', true)); assert.ok(ok('MapleChat ID: 69165380, hot pot tonight', true)); assert.ok(ok('maplechat id is 69165380', true));
  assert.ok(!ok('MapleChat ID 13800138000', true), '11 位的是手机号'); assert.ok(!ok('MapleChat ID 73821578 cell 13800138000', true));
});

test('空内容、超长内容被拒绝；首尾空白和多余空格被整理掉', () => {
  assert.ok(!ok('')); assert.ok(!ok('   ')); assert.ok(!ok(ZW + ZW)); assert.ok(!checkText('字'.repeat(201)).ok); assert.ok(checkText('字'.repeat(200)).ok);
  const r = checkText('  你好   多伦多  '); assert.ok(r.ok && r.text === '你好 多伦多');
  assert.ok(!checkText(123 as unknown as string).ok); assert.ok(!checkText(null as unknown as string).ok);
});
