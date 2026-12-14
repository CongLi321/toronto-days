// 建角色时「帮我起一个」用的名字表，和名字那一行要对玩家说的话。纯数据、纯函数，不碰界面。
// 手机键盘会挡住输入框，所以给一个不用打字的办法。The names are everyday first names from Toronto's mix (Canadian and newcomer), nobody's real full name, and none collides with a named neighbour in the game.
// 规则本身在 server/names.mjs（服务器和网页共用一份）。
import { checkName } from '../server/names.mjs';

export const NAME_IDEAS: readonly string[] = [
  /* First names you hear in Toronto: the common Canadian ones (English and French), and the ones newcomers bring from all over the world. Plain letters only (the name rule takes no accents or hyphens) */
  'Liam', 'Noah', 'Ethan', 'Owen', 'Tyler', 'Ryan', 'Connor', 'Jake', 'Dave', 'Mike', 'Matt', 'Emma', 'Olivia', 'Hannah', 'Sarah', 'Jess', 'Megan', 'Lauren', 'Katie', 'Brooke', 'Erin', 'Claire',
  'Maxime', 'Camille', 'Julien',
  'Arjun', 'Rohan', 'Anjali', 'Simran', 'Imran', 'Ayesha', 'Wei', 'Jun', 'Minh', 'Linh', 'Jiwoo', 'Minjun', 'Jomar', 'Maricel', 'Andre', 'Shanice',
  'Reza', 'Leila', 'Omar', 'Layla', 'Marco', 'Sofia', 'Diego', 'Camila', 'Tiago', 'Nikos', 'Oksana', 'Piotr', 'Kwame', 'Amara', 'Tunde', 'Hodan', 'Yonas',
];

/** 从表里挑一个。rnd 给一个 0 到 1 之间的数；not 是输入框里现在的名字，挑到同一个就换下一个，免得点了像没反应 */
export function pickName(rnd: () => number = Math.random, not = ''): string {
  const u = rnd(), n = NAME_IDEAS.length, i = u >= 0 && u < 1 ? Math.floor(u * n) : 0;
  return NAME_IDEAS[i] === not.trim() ? NAME_IDEAS[(i + 1) % n] : NAME_IDEAS[i];
}

/** 输入框下面那行红字：名字用不了时说原因，能用或者还没填就是空的 */
export function nameTrouble(name: string): string {
  if (!name.trim()) return '';
  const c = checkName(name);
  return c.ok ? '' : 'That name can\'t be used: ' + c.why;
}

/** 服务器不认这个名字时（比如后台新加的词）弹的那一句。why 是服务器回的原因，serverName 是服务器上现在的名字 */
export const nameBadText = (why: string, serverName: string): string => `That nickname can't be used: ${why}. You're still "${serverName}". Change it in Messages → Me.`;
