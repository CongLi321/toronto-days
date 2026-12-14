'use client';
import type { ReactNode } from 'react';
import { CLOCK_ZONE, torontoOffsetMin } from '../realClock';

/** 12-hour clock the way a North American phone shows it: 9:05 AM, 12:30 PM */
export function time12(hh: number, mm: number): { text: string; ap: 'AM' | 'PM' } {
  const h = ((hh + 11) % 12) + 1;
  return { text: `${h}:${mm < 10 ? '0' : ''}${mm}`, ap: hh < 12 ? 'AM' : 'PM' };
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Nov 27": today's date on the same clock the game's time of day runs on (realClock.ts) */
export function monthDay(ms: number = Date.now()): string {
  if (CLOCK_ZONE === 'toronto') { const d = new Date(ms + torontoOffsetMin(ms) * 60000); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; }
  const d = new Date(ms); return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** 头像：按 id 定颜色，显示名字第一个字 */
export function Avatar({ id, name, size = 40, on }: { id: string; name: string; size?: number; on?: boolean }) {
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
  const npc = id.startsWith('npc_');
  return (
    <span className="ava" style={{ width: size, height: size, fontSize: size * 0.44, background: npc ? '#2b2540' : `hsl(${h} 62% 52%)`, color: npc ? '#ffd23f' : '#fff' }}>
      {[...name][0] || 'T'}
      {on !== undefined && <i className={on ? 'dot on' : 'dot'} />}
    </span>
  );
}
export function ago(t: number): string {
  const d = (Date.now() - t) / 1000;
  if (d < 60) return 'just now'; if (d < 3600) return `${Math.floor(d / 60)} min ago`; if (d < 86400) return `${Math.floor(d / 3600)} h ago`;
  return `${Math.floor(d / 86400)} days ago`;
}
export function Head({ title, onBack, right, sub }: { title: string; onBack: () => void; right?: ReactNode; sub?: string }) {
  return (
    <div className="ph-head">
      <button className="ph-back" onClick={onBack} aria-label="Back">‹</button>
      <div className="ph-title"><b>{title}</b>{sub && <small>{sub}</small>}</div>
      <div className="ph-right">{right}</div>
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) { return <div className="ph-empty">{children}</div>; }
export function Offline() { return <div className="ph-offline">Not connected to the server. Social features are unavailable for now.<br />(For local development, first run: npm run server)</div>; }
/** 一行：标题 + 说明 + 右侧按钮（面板和手机里通用） */
export function Row({ title, sub, btn, onClick, off }: { title: string; sub: string; btn: string; onClick: () => void; off?: boolean }) {
  return <div className="row"><div><b>{title}</b><small>{sub}</small></div><button disabled={off} onClick={onClick}>{btn}</button></div>;
}
