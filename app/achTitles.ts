// 成就卡给的称号（2026-11-27）。这个文件一个 import 都没有：
// 存档那一头（store.ts → achNew.ts）、卡面（achCards.ts）、给别人看的家当（showOff.ts）都要查这张表，谁引它都不会成环。
// 存档里、发给别人的消息里放的都是卡的 id，不是字：玩家自己敲的字到不了别人的屏幕，字由每台设备自己从这张表里查。

/** 卡的 id → 称号。没有原型：别的玩家发来的 id 拿来查，查不到就是没有（'constructor'、'__proto__' 也查不到东西）。 */
export const ACH_TITLES: Record<string, string> = Object.assign(Object.create(null), {
  // 新加的 23 张卡里，19 张给称号（另外 4 张送摆设，见 achNew.ts）。
  wage1: 'Working Stiff',
  shift30: 'Shift Veteran',
  shift100: 'Workhorse',
  topjob: 'Top-Paid Worker',
  million: 'Millionaire',
  biz6: 'Big Boss',
  plot: 'House Owner',
  homes5: 'Toronto Landlord',
  quota: 'Registered Driver',
  topcar: 'ON Big Shot',
  nb12: 'Friend of the Block',
  door40: 'Street Wanderer',
  door100: 'Walking Map',
  albumall: 'Check-in Champ',
  eat10: 'Big Eater',
  clear7: 'Reliable',
  dream1: 'Dream Chaser',
  dream6: 'Made It',
  fish20: 'Fishing Nut',
  // 老的 34 张里顺手配上称号的 8 张：只在这里加字，它们的条件和奖金都没动。
  rich: '$100K Club',
  home: 'Homeowner',
  landlord: 'Rent Collector',
  debtfree: 'Debt-Free',
  iron: 'Steady Job',
  nb6: 'Familiar Face',
  team: 'Team Lead',
  hukou: 'New Torontonian',
});

/** 这张卡给的称号；不是字符串、不合规矩的 id、表里没有的 id，一律是空（调用的人拿空当「没有称号」）。 */
export const achTitle = (id: unknown): string => (typeof id === 'string' && /^[a-z0-9]{2,12}$/.test(id) && ACH_TITLES[id]) || '';
