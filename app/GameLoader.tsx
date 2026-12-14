'use client';
import CityLoading from './CityLoading';
import { Component, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { AccountProvider } from './ClerkAccount';
import GameEntry from './GameEntry';
import { CanDraw } from './NoWebGL';

// 游戏只在浏览器里跑（WebGL、canvas 贴图、localStorage 存档），不做服务端渲染
const Game = dynamic(() => import('./Game'), { ssr: false, loading: () => <CityLoading stage="files" /> });
/* 建角色页左上角的「老玩家？找回角色」（规格 accounts T8、T9）。建了角色以后它什么都不画，只启动提醒短信和切后台时传云存档 */
const AccountDoor = dynamic(() => import('./AccountDoor').then((m) => m.AccountDoor), { ssr: false });

/**
 * 兜底：游戏里任何地方出了没接住的错，不让玩家对着白屏。
 * 存档每次改动都已经写进本机了，所以重新加载就能接着玩；
 * 如果是存档本身有问题导致一进来就出错，给一个“只清本机存档”的出路（云端的那份不动，联上网会再同步回来）。
 */
class Guard extends Component<{ children: ReactNode }, { err: string }> {
  state = { err: '' };
  static getDerivedStateFromError(e: unknown) { return { err: (e instanceof Error ? e.message : String(e)) || 'Unknown error' }; /* 错误信息是空的也要显示这一页，不然会原样再画一遍、再崩一遍 */ }
  componentDidCatch(e: unknown) { console.error('Game error', e); }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="loading crash">
        <b>Something went wrong</b>
        <p>The game couldn't be displayed. Your progress is saved on this device; reload to keep playing.</p>
        <button onClick={() => location.reload()}>Reload</button>
        <button className="ghost" onClick={() => { if (confirm('This only clears the save on this device. Once you\'re online, your last synced progress is restored from the cloud. Are you sure?')) { const wipe = () => { try { localStorage.removeItem('szlife3d_v1'); } catch { /* 清不掉就算了 */ } location.reload(); }; /* 先让这一页停止存档再清，不然排着队的那次存档会把旧数据又写回去。存档模块到这时才去取（它一加载就读本机存储，不能在服务器渲染时引入） */ import('./store').then((m) => { m.stopSaving(); wipe(); }, wipe); } }}>Reload still not working? Clear the local save and try again</button>
        <small>Error details: {this.state.err.slice(0, 160)}</small>
      </div>
    );
  }
}

export default function GameLoader() {
  return <Guard><AccountProvider><GameEntry><CanDraw><Game /><AccountDoor /></CanDraw></GameEntry></AccountProvider></Guard>; /* 画不了 3D 的浏览器在这里拦下，说人话（NoWebGL.tsx）；别的错还是 Guard 兜着 */
}
