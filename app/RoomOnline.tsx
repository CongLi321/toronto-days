'use client';
// Keep presence registered independently of the venue controls.
import { useEffect, useLayoutEffect } from 'react';
import { whereKey } from './buildings';
import type { Inside } from './households';
import { getNet, reportAt, send, setNet, useNet } from './net';
import { ROOM_ASK_MS, sceneOfAt } from './roomCount';

// Discard the previous venue’s snapshot so peer discovery starts fresh on arrival.
function forgetCounts() { if (Object.keys(getNet().roomCounts).length) setNet({ roomCounts: {} }); }

export default function RoomOnline({ v }: { v: Inside }) {
  const lot = /^h:\d+$/.test(v.id) ? Number(v.id.slice(2)) : undefined;
  const at = whereKey(v), online = useNet((n) => n.status === 'on');
  /* 进屋报门牌，出门报空；断线以后再连上，这里会重跑一遍，等于重报。
     用 useLayoutEffect：出门的那一拍，要赶在外面的场景（街、大地图）装上去之前把“我出来了”记下，不然街景的头一条位置消息还会带着旧门牌 */
  useLayoutEffect(() => {
    if (!online || (!at && lot === undefined)) return;
    const scene = at ? sceneOfAt(at) : 'map';
    forgetCounts();
    if (at) reportAt(scene, at, undefined, v.entry);
    else reportAt(scene, '', lot);
    return () => { reportAt(scene, ''); forgetCounts(); };
  }, [at, lot, online, v.entry]);
  /* 一进屋问一次，之后每 12 秒问一次这栋楼里有几个人 */
  useEffect(() => {
    if (!at || !online) return;
    const ask = () => { send({ t: 'scene.counts' }); }; ask();
    const h = setInterval(ask, ROOM_ASK_MS); return () => clearInterval(h);
  }, [at, online]);
  return null;
}
