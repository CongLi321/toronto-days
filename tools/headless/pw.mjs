// 无头浏览器的小帮手：用一个单独的、看不见的 Chrome 配置目录打开本机的开发版游戏（自带一个测试玩家），
// 所以做检查的时候不会碰到主人正在玩的那个标签页，也不会用到主人的账号。
//
// 需要：开发服务器在跑（npm run dev），本机装了 Chrome，以及 playwright-core 这个库。
// 截图和配置目录放在系统临时目录的 szlife-headless/ 下面，不进仓库。
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE = path.join(os.tmpdir(), 'szlife-headless');
export const OUT = path.join(BASE, 'shots'); fs.mkdirSync(OUT, { recursive: true });

/** 打开游戏。profile：配置目录的名字（不同名字 = 不同的测试玩家，存档互不相干）；fresh：true 的话不自动建角色，停在建角色那一页；realClock：true 的话钟点用现实的北京时间 */
export async function open({ url = 'http://127.0.0.1:3000/play', w = 1100, h = 520, profile = process.env.SZ_PROFILE || 'checker' /* SZ_PROFILE: a profile of your own, so two people can run the headless tools at the same time */, fresh = false, realClock = false } = {}) {
  const ctx = await chromium.launchPersistentContext(path.join(BASE, 'profile-' + profile), { channel: 'chrome', headless: true, viewport: { width: w, height: h }, args: ['--mute-audio', '--ignore-gpu-blocklist'] });
  const page = ctx.pages()[0] || await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('E:' + String(e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  /* 游戏里的钟点平常跟现实里的北京时间走（app/realClock.ts）。检查的时候要固定钟点（calm(11) 就是上午 11 点），所以默认改回游戏自己的钟；realClock: true 才用现实的钟 */
  if (!realClock) await ctx.addInitScript(() => { window.__simClock = true; });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  // The local development build has an explicit preview at the Google sign-in gate.
  const preview = page.getByRole('button', { name: 'Local preview', exact: true });
  if (['localhost','127.0.0.1'].includes(new URL(page.url()).hostname)) {
    await page.waitForFunction(() => !!document.querySelector('.cz,.top') || [...document.querySelectorAll('button')].some(b => b.textContent === 'Local preview'), null, {timeout:90000});
    if (await preview.isVisible()) {
      await preview.click();
      const resume = page.getByRole('button', { name: 'Continue', exact: true });
      await page.waitForFunction(() => !!document.querySelector('.cz,.top') || [...document.querySelectorAll('h1')].some(h => h.textContent === 'Welcome back.'), null, {timeout:90000});
      if (await page.getByRole('heading', {name:'Welcome back.'}).isVisible()) await resume.click();
    }
  }
  await page.waitForFunction(() => !!window.__sz && (!!window.__scene || !window.__sz.get().created), null, { timeout: 90000 });
  if (!fresh) { await page.evaluate(() => { const g = window.__sz.get(); if (!g.created) window.__sz.set({ created: true, name: '巡检员', seenIntro: true }); }); await page.waitForFunction(() => !!window.__scene, null, { timeout: 90000 }); }
  await page.waitForTimeout(1500);
  const shot = async (name, opt = {}) => { const file = path.join(OUT, name + '.jpg'); await page.screenshot({ path: file, type: 'jpeg', quality: 72, ...opt }); return file; };
  /** 把各项需求拉满、把钟拨到指定的钟点、今天不再出街头事件：检查的时候不会被别的东西打断 */
  const calm = (hour = 10) => page.evaluate((hh) => { const z = window.__sz, g = z.get(); z.set({ panel: null, cevNow: null, cev: { day: Math.floor(g.mins / 1440), n: 2, at: g.mins, seen: [] }, mins: Math.floor(g.mins / 1440) * 1440 + hh * 60, hunger: 90, energy: 90, bladder: 90, hygiene: 90, fun: 90, social: 90, sick: null, money: Math.max(g.money, 3000) }); }, hour);
  return { ctx, page, errs, shot, calm, close: () => ctx.close() };
}
