// 跑服务器自测：自己起一个临时服务器（独立端口 + 临时数据目录），跑完就关掉、删掉。
// 这样测试账号不会混进开发用的数据库。运行：npm run server:test
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.TEST_PORT || '3111';
const dir = mkdtempSync(join(tmpdir(), 'szlife-test-'));
// 测试里所有连接都来自本机：允许同一 IP 的举报累计；打开管理通道（口令只在这个临时服务器上有效）
const env = { NODE_ENV: 'test', HOST: '127.0.0.1', PORT, DATA_DIR: dir, WS_URL: `ws://127.0.0.1:${PORT}`, AUTOMUTE_SAME_IP: '1', ADMIN_TOKEN: 'selftest-admin-token', MOD_TOKENS: '小王:selftest-mod-token-123,小李:selftest-mod-token-456', ADMIN_LOCK_FAILS: '8', ADMIN_MOD_OPS_PER_10MIN: '30', ADMIN_MOD_NOTICES_PER_10MIN: '5', MAX_PER_IP: '40', LOVE_NEED: '5', MARRY_NEED: '8',
  // 自测几秒钟内把所有功能跑一遍，几个身份又都从本机连：把“每分钟几次”“新号等一小时”“同网络共用冷却”这些放开，单独有检查去测它们
  NUDGE_PER_MIN: '500', REPORT_MIN_AGE_MINUTES: '0', AD_MIN_AGE_MINUTES: '0', AD_PER_IP: '0', LOVE_ASK_GAP_SEC: '0',
  // 邮箱账号那一段：信写进临时目录的 outbox.jsonl，自测从那里读验证码；同一个网络一小时能要的封数放宽。自测建的账号快 30 个了（每个网络每小时的上限），也放宽
  MAIL_MODE: 'dev', ACCT_PER_IP_HOUR: '100', MAX_NEW_PER_IP: '60' };

const server = spawn(process.execPath, [join(here, 'index.mjs')], { env, stdio: ['ignore', 'pipe', 'inherit'] });
let done = false;
const finish = (code) => { if (done) return; done = true; server.kill(); try { rmSync(dir, { recursive: true, force: true }); } catch { /* 留着也无妨 */ } process.exit(code); };
server.on('exit', (code) => { if (!done) { console.error('服务器提前退出，代码', code); finish(1); } });
const timer = setTimeout(() => { console.error('服务器 15 秒内没有启动'); finish(1); }, 15000);
let buf = '';
server.stdout.on('data', (d) => {
  buf += d.toString();
  if (!buf.includes('Realtime server started') || timer._destroyed) return;
  clearTimeout(timer); timer._destroyed = true;
  const test = spawn(process.execPath, [join(here, 'selftest.mjs')], { env, stdio: 'inherit' });
  test.on('exit', (code) => finish(code ?? 1));
});
