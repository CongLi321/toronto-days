'use client';
import { useSyncExternalStore } from 'react';
import { get, set } from '../store';
import { getNet, sceneKey, type Group, type Pub } from '../net';
import { chatWithResident } from '../residentChat';

let pending: { app: string; peer?: Pub; group?: Group } | null = null;
/** 打开手机；可直接跳到某个应用（比如点通知） */
/** 每叫一次“打开手机”就加一，手机本来就开着的时候也能靠它知道“又有人要它切到别的应用” */
let openSeq = 0; const seqSubs = new Set<() => void>();
export const usePhoneSequence = () => useSyncExternalStore(f => { seqSubs.add(f); return () => { seqSubs.delete(f); }; }, () => openSeq, () => 0);
export function takePhoneTarget() { const next = pending; pending = null; return next; }
export function openPhone(app?: string, peer?: Pub, group?: Group) { pending = app ? { app, peer, group } : null; openSeq++; seqSubs.forEach((f) => f()); set({ panel: 'phone' }); }

export function messagePlayer(person: Pick<Pub, 'id' | 'name' | 'look'>) {
  const s = get(), friend = getNet().friends.find(f => f.id === person.id);
  openPhone('wx', friend || { id: person.id, name: person.name, look: person.look, no: '', bio: '', on: true, where: sceneKey(s.mode, s.district) });
}

export function messageResident(i: number) {
  chatWithResident(i, true);
  openPhone('wx');
}

