// 防“行尾注释吃掉后面的代码”。
// 这个项目里很多行写得很长，一行好几句。有三次把 `// 注释` 加在一行中间，后面的语句就悄悄变成了注释的一部分：
// 两次是语法错误当场发现，一次是服务器的街头语音开关从此不生效，直到别人审查才看出来。
// 这里扫一遍源码：行尾注释里如果还有“像语句的东西”（标识符后面跟着括号或等号，并且以分号或右花括号结尾），就算失败。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const files = [
  ...readdirSync(join(ROOT, 'app')).filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => join(ROOT, 'app', f)),
  ...readdirSync(join(ROOT, 'app', 'phone')).filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => join(ROOT, 'app', 'phone', f)),
  ...readdirSync(join(ROOT, 'server')).filter((f) => f.endsWith('.mjs')).map((f) => join(ROOT, 'server', f)),
];

/** 找出一行里真正的行尾注释（跳过字符串、模板串、正则和网址里的 //） */
function trailingComment(line: string): string | null {
  let quote = '';
  for (let i = 0; i < line.length - 1; i++) {
    const c = line[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '/' && line[i + 1] === '/' && line[i - 1] !== ':' && line[i - 1] !== '\\') return i === line.search(/\S/) ? null : line.slice(i + 2);
  }
  return null;
}
const looksLikeCode = (comment: string) => /[A-Za-z_$][\w$.]*\s*(\(|=[^=>])/.test(comment) && /[;}]\s*$/.test(comment);

test('行尾注释后面没有被吃掉的代码', () => {
  const bad: string[] = [];
  for (const f of files) {
    if (f.endsWith('comments.test.ts')) continue;
    readFileSync(f, 'utf8').split('\n').forEach((line, n) => { const c = trailingComment(line); if (c && looksLikeCode(c)) bad.push(`${f.slice(ROOT.length + 1)}:${n + 1}  //${c.slice(0, 90)}`); });
  }
  assert.deepEqual(bad, [], '这些行的注释里像是藏着代码，把注释改成 /* */ 或者另起一行：\n' + bad.join('\n'));
});

test('这个检查认得出当初那个错误', () => {
  const line = "    ws.pos = { x: 1 }; // 0 站 1 走 2 跑 ws.voice = !!m.voice;";
  assert.ok(looksLikeCode(trailingComment(line)!));
  assert.equal(trailingComment("const u = 'http://a.b/c'; f();"), null);
  assert.ok(!looksLikeCode(trailingComment('  set({ a: 1 }); // 普通的说明文字')!));
});
