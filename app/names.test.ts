// 名字规则的测试（server/names.mjs、app/nameIdeas.ts）：正常的名字不误伤；冒充官方的、全是数字的、带符号的拦住；对玩家说的话一个字不差。
// 这一份合并了两份规格的要求（开局那份的四条规则、账号那份的「官方名字保留」），词表按施工总表的裁定 1。运行：npx tsx --test app/names.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkName, NAME_MAX, NAME_WHY } from '../server/names.mjs';
import { setExtraWords } from '../server/moderation.mjs';
import { NAME_IDEAS, nameBadText, nameTrouble, pickName } from './nameIdeas';
import { NEIGHBORS } from './neighbors';

const CHARS = 'Names can only use letters, numbers and Chinese characters', DIGITS = 'A name can\'t be all numbers', OFFICIAL = 'This name could be mistaken for staff or an organization. Pick another one';
/** 没通过的原因；通过了是空的 */
const why = (t: unknown) => { const r = checkName(t); return r.ok ? '' : r.why; };
/** 通过以后整理好的名字；没通过是 null */
const text = (t: unknown) => { const r = checkName(t); return r.ok ? r.text : null; };
/* 看不见的、容易写错的字都用编号拼出来，免得源文件里藏着认不出的东西：零宽空格、间隔号、全角写法 */
const ZW = String.fromCharCode(0x200b), DOT = String.fromCharCode(0xb7);
const wide = (s: string) => [...s].map((c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0)).join('');
const short = (list: string[]) => list.filter((n) => [...n].length <= NAME_MAX);

test('对玩家说的三句话和字数上限，一个字不差', () => {
  assert.deepEqual(NAME_WHY, { chars: CHARS, digits: DIGITS, official: OFFICIAL });
  assert.equal(NAME_MAX, 12);
});

test('正常的名字都能用，拿回来的是整理好的名字', () => {
  for (const n of ['Liam', '阿杰 Jay', '多漂1234', 'Priya S', 'Kevin Zhang', 'Tom_01', '阿依古丽' + DOT + '买买提', '3号线常客', '一二三', 'No1', '2B', 'Z', '陈', '字'.repeat(12), 'a'.repeat(12)]) assert.equal(text(n), n, `被误拦：${n}(${why(n)})`);
  /* 服务器给新账号起的默认名字（多漂 + 枫信号后四位）必须过得了自己的规则，不然每次连上都会被拒 */
  for (const no of ['0000', '0007', '1234', '9999']) assert.equal(text('Newcomer' + no), 'Newcomer' + no);
  assert.equal(text('  小   陈 '), '小 陈', '首尾的空白去掉，中间的压成一个空格');
  assert.equal(text('Ana ' + ZW + '陈'), 'Ana 陈', '看不见的字符不留在名字里');
  assert.equal(text(wide('ABC') + '小陈' + wide('01')), 'ABC小陈01', '全角的字母数字换成半角');
});

test('第一条照旧：空的、太长的、违规词、链接、联系方式，话沿用文字检查那边的', () => {
  for (const n of ['', '   ', ZW + ZW, 123, null, undefined, {}, ['Liam']]) assert.equal(why(n), 'Text is empty', JSON.stringify(n));
  assert.equal(why('字'.repeat(13)), 'Too long: 12 characters max'); assert.equal(why('a'.repeat(13)), 'Too long: 12 characters max');
  for (const n of ['www.abc.com', 'abc.cn', 'http://a.b']) assert.equal(why(n), 'Links aren\'t allowed in public', n);
  for (const n of ['wechat abc12', 'add me on qq', 'vx Chen', '13800138000', '小陈13800138', '138 001 3800']) assert.equal(why(n), 'Contact info isn\'t allowed in public', n);
  assert.equal(why('陈' + wide('13800138000')), 'Contact info isn\'t allowed in public', '全角写的手机号也认得出');
  assert.equal(why(wide('www.abc.com')), 'Links aren\'t allowed in public', '全角写的网址也认得出');
  assert.equal(why('GamblingKing'), 'This contains content that isn\'t allowed'); assert.equal(why('Gam bling'), 'This contains content that isn\'t allowed');
});

test('后台加的词对名字也管用（服务器上才有这些词，网页那边靠服务器回话兜底）', () => {
  try {
    setExtraWords(['坏词', 'Bad Word']); assert.equal(why('小坏词'), 'This contains content that isn\'t allowed'); assert.equal(why('坏_词'), 'This contains content that isn\'t allowed'); assert.equal(why('BADWORD 01'), 'This contains content that isn\'t allowed'); assert.equal(why('b_a_d_word'), 'This contains content that isn\'t allowed');
  } finally { setExtraWords([]); }
  assert.equal(text('小坏词'), '小坏词', '词撤掉以后又能用了');
});

test('第二条：只能用汉字、字母、数字、空格、间隔号、下划线', () => {
  for (const n of ['小陈😀', '小-陈', '小陈!', '小陈（多伦多）', '小陈@多伦多', '小/陈', '小.陈', '官.方', '官。方', '小陈~', '《小陈》', 'さくら', 'Жук', 'café', '김철수']) assert.equal(why(n), CHARS, n);
  /* 只有分隔符的名字看上去是空的 */
  for (const n of ['_', '___', DOT, '_ ' + DOT, '- -', '*']) assert.equal(why(n), CHARS, n);
});

test('第三条：不能全是数字（中间夹空格、下划线、间隔号，或者写成全角，也算全是数字）', () => {
  for (const n of ['1234567', '007', '1', '1 2 3', '12_34', '1' + DOT + '2', wide('123'), '_42_']) assert.equal(why(n), DIGITS, n);
  for (const n of ['一二三', '3号线', 'No1', '2B', '1a']) assert.equal(why(n), '', n);
});

test('第四条：带着机构和岗位的叫法就不收，放在哪儿、怎么拆开写都一样', () => {
  const PART = ['Support', 'Moderator', 'Owner', 'OpsTeam', 'SystemMsg', 'SystemNotice', 'Toronto Days', 'Bay Street', 'RCMP', 'police', 'government', 'courthouse', 'prosecutor', 'TVnews', 'reporter'];
  for (const w of PART) for (const n of short([w, 'Miss ' + w, w + '01', 'Dr ' + w + ' Jr', [...w].join(' '), [...w].join(DOT), [...w].join('_'), ' ' + w + ' ', w + ZW])) assert.equal(why(n), OFFICIAL, n);
  assert.equal(why('Live Support'), OFFICIAL); assert.equal(why('BayStreet Bk'), OFFICIAL); assert.equal(why('TorontoLife1'), OFFICIAL); assert.equal(why('TorontoDays1'), OFFICIAL); assert.equal(why('SYSTEM MSG'), OFFICIAL);
});

test('第四条：太短的词要整个名字就是它才不收，夹在普通名字里的不误伤', () => {
  const WHOLE = ['system', 'staff', 'notice', 'mod', 'news', 'maplechat', 'maple', 'aimaple', 'gm', 'admin', 'official'];
  for (const w of WHOLE) for (const n of short([w, w.toUpperCase(), [...w].join(' '), [...w].join('_'), '_' + w + '_', ' ' + w + ' ', DOT + w, w + ZW])) assert.equal(why(n), OFFICIAL, n);
  for (const n of [wide('GM'), wide('admin'), wide('Official'), wide('AI') + 'maple', 'Ai Maple', 'Maple', 'MapleChat']) assert.equal(why(n), OFFICIAL, n);
  for (const n of ['Maple Leafs', 'ecosystem', 'SystemsEng', 'staffroom', 'noticeboard', 'modest', 'Newsie', 'MapleChatty', '小枫圳人', 'Priya']) assert.equal(text(n), n, `被误拦：${n}(${why(n)})`);
});

test('第四条：gm、admin、official 被别的字隔开了也不收；夹在字母中间的是普通单词，能用', () => {
  for (const n of ['GM', 'Admin', 'ADMIN', 'admin_01', 'admin01', 'GM 小陈', '小陈gm', '小陈GM', 'gm8', 'GM01', 'my_gm', 'big gm', 'Official小店', '小店official', 'a_d_m_i_n', 'g m', 'g' + DOT + 'm', '小 g m 陈']) assert.equal(why(n), OFFICIAL, n);
  for (const n of ['program', 'GMT8', 'unofficial', 'badminton', 'sysadmin', 'admins', 'big_mom', 'egm', 'Ogma']) assert.equal(text(n), n, `被误拦：${n}(${why(n)})`);
});

test('第四条：换成繁体写也认得出', () => {
  /* English build: the look-alike spellings are Cyrillic letters standing in for Latin ones (а е о с р); such names are refused outright by the character rule */
  const CYR: Record<string, string> = { a: String.fromCharCode(0x430), e: String.fromCharCode(0x435), o: String.fromCharCode(0x43e), c: String.fromCharCode(0x441), p: String.fromCharCode(0x440) };
  const fake = (s: string, ...swap: string[]) => [...s].map((ch) => (swap.includes(ch) ? CYR[ch] : ch)).join('');
  for (const n of [fake('admin', 'a'), fake('police', 'o'), fake('support', 'p'), fake('moderator', 'e', 'o'), fake('system', 'e'), fake('official', 'c'), fake('reporter', 'p', 'e')]) { assert.notEqual(n, n.normalize('NFKC').replace(/[^\x20-\x7e]/g, '?')); assert.equal(why(n), CHARS, n); }
  assert.equal(text('生態系統'), '生態系統');
});

test('「帮我起一个」的名字表：四十来个，不重样，每一个都过得了规则，不和有名字的街坊撞', () => {
  assert.ok(NAME_IDEAS.length >= 40 && NAME_IDEAS.length <= 60, '名字表有 ' + NAME_IDEAS.length + ' total'); assert.equal(new Set(NAME_IDEAS).size, NAME_IDEAS.length, '有重样的');
  for (const n of NAME_IDEAS) { assert.equal(text(n), n, `${n} 过不了规则：${why(n)}`); assert.ok([...n].length >= 2 && [...n].length <= NAME_MAX, n); assert.equal(nameTrouble(n), ''); }
  /* Toronto's mix: common Canadian first names and newcomer first names, and none of the old "Xiao / Ah / Lao" forms */
  for (const n of ['Liam', 'Emma', 'Camille', 'Arjun', 'Wei', 'Maricel', 'Shanice', 'Reza', 'Minjun', 'Diego', 'Oksana', 'Kwame']) assert.ok(NAME_IDEAS.includes(n), '少了 ' + n);
  for (const n of NAME_IDEAS) assert.ok(!/^(Xiao|Ah|Lao|Da) /.test(n) && /^[A-Z][a-z]+$/.test(n), n + ' is not a plain first name');
  const folk = [...Object.values(NEIGHBORS).map((x) => x.name), 'Mom', 'Dad', 'A friend from back home', 'College career advisor', 'Landlord', 'maple'];
  for (const n of NAME_IDEAS) assert.ok(!folk.some((f) => f.includes(n)), `${n} 和游戏里的人撞名`);
});

test('挑名字：随机数落在哪一格就是哪一个，坏的随机数不出错，不会挑到输入框里现在这个', () => {
  const n = NAME_IDEAS.length, last = NAME_IDEAS[n - 1];
  NAME_IDEAS.forEach((name, i) => assert.equal(pickName(() => (i + 0.5) / n), name));
  assert.equal(pickName(() => 0), NAME_IDEAS[0]); assert.equal(pickName(() => 0.9999999), last);
  for (const u of [1, 5, -0.1, NaN, Infinity]) assert.equal(pickName(() => u), NAME_IDEAS[0], String(u));
  assert.equal(pickName(() => 0, NAME_IDEAS[0]), NAME_IDEAS[1]); assert.equal(pickName(() => 0, ' ' + NAME_IDEAS[0] + ' '), NAME_IDEAS[1]); assert.equal(pickName(() => 0.9999999, last), NAME_IDEAS[0], '最后一个的下一个绕回开头');
  assert.equal(pickName(() => 0, '别的名字'), NAME_IDEAS[0]);
  for (let i = 0; i < 50; i++) assert.ok(NAME_IDEAS.includes(pickName()), '不传随机数时用 Math.random');
});

test('输入框下面那行字：还没填、能用的时候是空的，用不了时说原因', () => {
  for (const n of ['', '   ', 'Liam', '阿杰 Jay']) assert.equal(nameTrouble(n), '');
  assert.equal(nameTrouble('1234567'), 'That name can\'t be used: ' + DIGITS);
  assert.equal(nameTrouble('小陈😀'), 'That name can\'t be used: ' + CHARS);
  assert.equal(nameTrouble('BayStreet Bk'), 'That name can\'t be used: ' + OFFICIAL);
  assert.equal(nameTrouble('字'.repeat(13)), 'That name can\'t be used: Too long: 12 characters max');
  assert.equal(nameTrouble('13800138000'), 'That name can\'t be used: Contact info isn\'t allowed in public');
});

test('服务器不认名字时弹的那一句', () => {
  assert.equal(nameBadText('A name can\'t be all numbers', '多漂1234'), 'That nickname can\'t be used: A name can\'t be all numbers. You\'re still "多漂1234". Change it in Messages → Me.');
  assert.equal(nameBadText(OFFICIAL, 'Liam'), 'That nickname can\'t be used: This name could be mistaken for staff or an organization. Pick another one. You\'re still "Liam". Change it in Messages → Me.');
});
