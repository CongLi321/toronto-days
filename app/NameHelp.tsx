'use client';
// 建角色第一步，名字输入框下面的那一行：名字用不了时用红字说原因，旁边一个「帮我起一个」。
// 手机键盘会挡住输入框，点一下就填好一个名字，不用打字。规则和服务器用的是同一个函数（server/names.mjs），所以这里说能用的，报上去一般也能用。
// 没有自己的样式文件：按钮用面板里现成的 .ghost，其余几项写在行内，免得为一行字去动 globals.css。
import { nameTrouble, pickName } from './nameIdeas';

export default function NameHelp({ name, onPick }: { name: string; onPick: (name: string) => void }) {
  const bad = nameTrouble(name);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '-4px 0 10px' }}>
      <small aria-live="polite" style={{ flex: 1, minWidth: 0, color: '#d32f2f', fontSize: 12, fontWeight: 700, lineHeight: 1.35 }}>{bad}</small>
      <button type="button" className="ghost" style={{ flex: 'none', minHeight: 36, fontSize: 13 }} onClick={() => onPick(pickName(Math.random, name))}>🎲 Pick one for me</button>
    </div>
  );
}
