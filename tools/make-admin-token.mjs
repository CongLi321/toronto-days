// 生成本机开发用的后台口令，写进 server/admin.dev.env（已经有就不动它）。
// 用法：node tools/make-admin-token.mjs          然后  npm run server:admin
//
// 这里生成的口令以 dev-only- 开头：服务器在 NODE_ENV=production 时不认它，所以不会被误用到线上。
// 上线用的口令请自己另外生成（至少 16 位的随机字符），设在服务器的环境变量 ADMIN_TOKEN / MOD_TOKENS 里，不要写进任何文件提交上去。
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

const file = new URL('../server/admin.dev.env', import.meta.url);
if (existsSync(file) && !process.argv.includes('--force')) { console.log('server/admin.dev.env 已经有了，没有改动。要换一个口令：node tools/make-admin-token.mjs --force'); process.exit(0); }
const token = () => 'dev-only-' + randomBytes(18).toString('base64url');
writeFileSync(file, [
  '# 本机开发用的后台口令（tools/make-admin-token.mjs 生成）。只在这台电脑上用，不要提交、不要发给别人。',
  '# 用它启动实时服务器：npm run server:admin    然后打开 http://localhost:3000/admin',
  '# 第一行是站长（什么都能做），第二行是一个叫“小王”的管理员（只能处理玩家、举报和内容）。',
  'ADMIN_TOKEN=' + token(),
  'MOD_TOKENS=小王:' + token(),
  '',
].join('\n'));
console.log('已生成 server/admin.dev.env（口令在文件里，这里不显示）。');
