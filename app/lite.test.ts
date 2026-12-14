// 省电模式第一次打开时靠猜。猜错的代价：手机和平板没开省电，大地图直接卡住；电脑被误开，画面白白变糙。
import test from 'node:test';
import assert from 'node:assert/strict';
import { canvasDpr, guessLite, isLite } from './lite';

// 下面是各家浏览器报的标识的样子（型号、版本号随手写的，判断不看它们）
const UA = {
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  /* 为了只测「HarmonyOS」这一个词，这一条里没有 Android，也没有 Mobile */
  harmony: 'Mozilla/5.0 (Linux; HarmonyOS; NOH-AN00) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/99.0.4844.88 Safari/537.36',
  /* 老 iPad（iPadOS 13 以前）自己报 iPad；同样为了只测这一个词，去掉了原本带着的 Mobile */
  ipadOld: 'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Safari/604.1',
  /* 现在的 iPad 和 Mac 报的是同一条 */
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  linux: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
};

test('手机和老 iPad：默认省电，哪怕是 8 核', () => {
  assert.equal(guessLite(UA.android, 5, 8), true, '安卓');
  assert.equal(guessLite(UA.iphone, 5, 6), true, 'iPhone');
  assert.equal(guessLite(UA.harmony, 5, 8), true, '鸿蒙');
  assert.equal(guessLite(UA.ipadOld, 5, 8), true, '报 iPad 的老 iPad');
  assert.equal(guessLite(UA.android, 0, 8), true, '认的是标识，触点读不到也一样');
});

test('现在的 iPad（Mac 的标识加多点触摸）：默认省电', () => {
  assert.equal(guessLite(UA.mac, 5, 8), true);
  assert.equal(guessLite(UA.mac, 2, 8), true, '两个触点就算');
});

test('真的 Mac：不省电', () => {
  assert.equal(guessLite(UA.mac, 0, 8), false);
  assert.equal(guessLite(UA.mac, 1, 8), false, '一个触点不算多点触摸');
});

test('带触摸屏的 Windows 笔记本：不省电', () => {
  assert.equal(guessLite(UA.windows, 10, 8), false, '多点触摸只对 Mac 的标识有意义');
  assert.equal(guessLite(UA.linux, 10, 16), false);
});

test('不管什么标识，四核和四核以下都省电', () => {
  for (const ua of [UA.windows, UA.mac, UA.linux]) {
    assert.equal(guessLite(ua, 0, 4), true, ua);
    assert.equal(guessLite(ua, 0, 2), true, ua);
    assert.equal(guessLite(ua, 0, 6), false, ua);
  }
});

test('读不到核心数（0）：按 8 核算，电脑不会因此被误开省电', () => {
  assert.equal(guessLite(UA.windows, 0, 0), false);
  assert.equal(guessLite(UA.mac, 0, NaN), false);
  assert.equal(guessLite(UA.android, 0, 0), true, '手机照旧认标识');
});

test('不在浏览器里（服务器渲染、测试）：不省电，也不报错', () => {
  assert.equal(isLite(), false);
});

test('mobile density respects the screen in both orientations and the selected quality', () => {
  const screen = {mode:'auto' as const, mobile:true, lean:true, weak:false, native:3, width:390, height:844};
  assert.equal(canvasDpr(screen), 2);
  assert.equal(canvasDpr({...screen, width:844, height:390, preview:true}), 2);
  assert.equal(canvasDpr({...screen, mode:'high'}), 2.5);
  assert.equal(canvasDpr({...screen, mode:'saver'}), 1);
  assert.equal(canvasDpr({...screen, native:1}), 1);
  assert.equal(canvasDpr({...screen, weak:true}), 1.5);
  const tablet = {...screen, width:1024, height:1366};
  assert.ok(canvasDpr(tablet) ** 2 * tablet.width * tablet.height <= 2_400_001);
  assert.equal(canvasDpr({...screen, mobile:false, lean:false}), 1.5);
});
