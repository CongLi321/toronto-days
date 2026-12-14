'use client';
import { useSyncExternalStore } from 'react';
import { activities } from '../server/meetupActivities.mjs';
import { act } from './net';
export { activities };
export type Kind = keyof typeof activities;
export const kinds: Kind[] = ['arena','lake','home','square'];
export type Person = {id:string; name:string; look:number};
export type Plan = {code:string; kind:Kind; host:Person; guest:Person|null; created:number; done:number; later:boolean; turns:Record<string,string>; photo:string; pinned:string[]};
export type Offer = {code:string; host:string; kind:Kind};
type Snapshot = {rows:Plan[]; offers:Offer[]};
const empty:Snapshot={rows:[],offers:[]};
let data=empty;
const subs=new Set<()=>void>();
export function updatePlans(p:Partial<Snapshot>) {data={...data,...p};subs.forEach(f=>f());}
export const clearPlans=()=>updatePlans(empty);
export const usePlans=()=>useSyncExternalStore((f)=>{subs.add(f);return ()=>{subs.delete(f);};},()=>data,()=>empty);
export const meetAction=(action:string,fields:Record<string,unknown>={})=>act({t:'meet.'+action,...fields});
export const meetupLandmark = (kind:Exclude<Kind,'home'>) => ({arena:'raptors',lake:'pinelake',square:'baoan'} as const)[kind];
export const cover=(kind:Kind)=>kind==='home'?'/promo/hello-toronto.webp':'/promo/visit-'+activities[kind].image+'.webp';

