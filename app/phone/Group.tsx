'use client';
import { useEffect, useRef, useState } from 'react';
import { act, setOpenGroup, useNet, type GMsg, type Group } from '../net';
import { DISTRICTS, PLANS, type DistrictId } from '../data';
import { bump, get, toast, travel } from '../store'; import { stayPut } from '../moveDo';
import { Avatar, Empty, Head, ago, time12 } from './ui';

const went = new Set<string>(); // 这次打开游戏期间已经去过的局（社交奖励只给一次）
const hhmm = (t: number) => { const d = new Date(t), c = time12(d.getHours(), d.getMinutes()); return `${c.text} ${c.ap}`; };
/** 群里的一张“约局”卡片 */
function PlanCard({ m, gid, me }: { m: GMsg; gid: string; me?: string }) {
  const p = m.plan!; const def = PLANS[p.what]; const where = DISTRICTS[p.where as DistrictId]; const inIt = p.in.some((x) => x.id === me);
  const left = Math.round((p.at - Date.now()) / 60000); const over = left < -60;
  const goNow = () => {
    if (!where || stayPut()) return; const before = get().district, mode = get().mode; travel(p.where as DistrictId);
    if (get().mode === 'street' && get().district === p.where && (before !== p.where || mode !== 'street' || !went.has(m.id))) { if (!went.has(m.id)) { went.add(m.id); bump('social', 15); bump('fun', 8); toast(`You're at ${where.name}, waiting for everyone for ${def?.name || 'the meetup'}. Social +15`); } }
  };
  return (
    <div className={'plan' + (over ? ' over' : '')}>
      <b>{def?.icon || '📅'} {def?.name || 'Get-together'} · {where?.name || 'the usual spot'}</b>
      <small>{m.name} started this · {over ? 'Ended' : left > 0 ? `Meet at ${hhmm(p.at)} (in ${left} min)` : 'Go now'}</small>
      <small>{p.in.length ? `Going: ${p.in.map((x) => x.name).join(', ')}` : 'No one is in yet'}</small>
      {!over && <div><button className={inIt ? 'ghost' : ''} onClick={() => act({ t: 'group.join', id: gid, msg: m.id })}>{inIt ? 'Can\'t go' : 'I\'m in'}</button>{inIt && <button onClick={goNow}>Head out →</button>}</div>}
    </div>
  );
}

/** 发起群聊：起名 + 勾选好友 */
export function NewGroup({ back }: { back: () => void }) {
  const friends = useNet((s) => s.friends); const [name, setName] = useState(''); const [pick, setPick] = useState<string[]>([]);
  const toggle = (id: string) => setPick((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <div className="ph-app">
      <Head title="New group chat" onBack={back} />
      <div className="ph-body"><div className="list">
        <div className="search"><input value={name} maxLength={16} placeholder="Group name, e.g. Parkdale neighbours" onChange={(e) => setName(e.target.value)} /></div>
        <h4>Who to add ({pick.length})</h4>
        {friends.map((f) => <div className="li tap" key={f.id} onClick={() => toggle(f.id)}><Avatar id={f.id} name={f.name} on={f.on} /><div><b>{f.name}</b></div><span className="meta">{pick.includes(f.id) ? '✅' : '◻️'}</span></div>)}
        {!friends.length && <Empty>Add a few friends first, then you can start a group.</Empty>}
        <button className="primary" style={{ width: '100%', marginTop: 12 }} disabled={!name.trim() || !pick.length} onClick={() => { if (act({ t: 'group.create', name, members: pick })) back(); }}>Create group</button>
      </div></div>
    </div>
  );
}

export function GroupView({ group, back }: { group: Group; back: () => void }) {
  const list = useNet((s) => s.groupMsgs[group.id]) || [], members = useNet((s) => s.groupMembers[group.id]) || [], me = useNet((s) => s.me), friends = useNet((s) => s.friends), blocked = useNet((s) => s.blocked);
  const [text, setText] = useState(''); const [menu, setMenu] = useState(false); const end = useRef<HTMLDivElement>(null);
  const [planning, setPlanning] = useState(false); const [what, setWhat] = useState('food'); const [mins, setMins] = useState(10);
  useEffect(() => { setOpenGroup(group.id); return () => setOpenGroup(null); }, [group.id]);
  /* 跟着最后一条消息滚到底。以前看的是条数，而列表有上限，满了以后条数不再变，新消息来了也不滚 */
  const lastKey = list.length ? (list[list.length - 1] as { id?: string; t?: number }).id || String((list[list.length - 1] as { t?: number }).t || list.length) : '';
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lastKey, list.length]);
  const say = () => { const t = text.trim(); if (t && act({ t: 'group.send', id: group.id, text: t })) setText(''); };
  const canAdd = friends.filter((f) => !members.some((m) => m.id === f.id));
  return (
    <div className="ph-app chat">
      <Head title={group.name} sub={`${members.length || group.n} members`} onBack={back} right={<button title="Members" onClick={() => setMenu(!menu)}>⋯</button>} />
      {menu && (
        <div className="sheet wide">
          <b>Members</b>
          {members.map((m) => <span key={m.id}>{m.name}{m.id === group.owner ? ' (owner)' : ''}{m.on ? ' · online' : ''}</span>)}
          {canAdd.length > 0 && <b>Add friends to group</b>}
          {canAdd.map((f) => <button key={f.id} onClick={() => act({ t: 'group.add', id: group.id, uid: f.id })}>+ {f.name}</button>)}
          <button onClick={() => { act({ t: 'group.leave', id: group.id }); back(); }}>Leave group</button>
        </div>
      )}
      <div className="msgs">
        {list.filter((m) => !blocked.includes(m.uid)).map((m) => (m.sys ? <div className="sys" key={m.id}>{m.text}</div> : m.plan ? <PlanCard key={m.id} m={m} gid={group.id} me={me?.id} /> : (
          <div key={m.id} className={'msg room' + (m.uid === me?.id ? ' mine' : '')}>
            {m.uid !== me?.id && <Avatar id={m.uid} name={m.name} size={30} />}
            <div><small>{m.name} · {ago(m.t)}</small><div className="bub">{m.text}</div></div>
          </div>
        )))}
        <div ref={end} />
      </div>
      {planning && (
        <div className="tray planform">
          <div className="chips">{Object.entries(PLANS).map(([id, p]) => <button key={id} className={what === id ? 'on' : ''} onClick={() => setWhat(id)}>{p.icon} {p.name}</button>)}</div>
          <div className="chips">{[[0, 'now'], [10, 'In 10 min'], [30, 'In half an hour'], [120, 'In 2 hours']].map(([n, l]) => <button key={n} className={mins === n ? 'on' : ''} onClick={() => setMins(n as number)}>{l}</button>)}</div>
          <button className="primary" onClick={() => { if (act({ t: 'group.plan', id: group.id, what, where: PLANS[what].where, mins })) setPlanning(false); }}>Plan: {PLANS[what].name} · {DISTRICTS[PLANS[what].where].name}</button>
        </div>
      )}
      <div className="inbar"><button title="Plan a meetup" onClick={() => setPlanning(!planning)}>📅</button><input value={text} maxLength={200} aria-label="Message" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) say(); }} /><button className="go" disabled={!text.trim()} onClick={say}>Send</button></div>
    </div>
  );
}
