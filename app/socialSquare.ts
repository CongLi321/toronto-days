'use client';
import type { DistrictId } from './data';
import { SPOT_OF_PLACE } from './spots';
import { insideNow, leaveInside } from './inside';
import { armArrive, dropArrive, enterInto } from './mapGo';
import { afterTrip, whereNow } from './moveDo';
import { verdict } from './moveRule';
import { leaveVisit, net } from './net';
import { get, go, set, toast } from './store';
import { square } from '../server/firstParty.mjs';

export function openSocialSquare() { window.dispatchEvent(new Event('td-open-square')); }

// A free rendezvous within Toronto. Keep ordinary travel, border and busy checks intact.
export function joinPublicPlace(place: string): boolean {
  const d = SPOT_OF_PLACE[place]?.id as DistrictId;
  if (!d || (place !== square && !net().publicSpots?.[place])) return false;
  const w = whereNow(), v = verdict(w, { t: 'into', d });
  if (v.k === 'no') { toast(v.say); return false; }
  if (v.k === 'trip' && v.border) { toast('Return to Toronto first, then join from Square.'); return false; }
  if (w.visit) leaveVisit();
  afterTrip(null, false);
  // InsideBar interprets a null panel as leaving the venue. Keep the current
  // door selected when joining the same square again, including from Messages.
  if (get().mode === 'street' && get().district === d && insideNow()?.place === place) {
    set({ panel: place });
    return true;
  }
  if (get().panel) set({ panel: null });
  if (get().mode === 'street' && get().district === d) {
    return enterInto(d, place);
  }
  leaveInside();
  armArrive(d, place);
  if (go('street', d)) return true;
  dropArrive();
  return false;
}
