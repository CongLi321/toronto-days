'use client';
import { useEffect, useRef } from 'react';
import { SHARE_BONUS, validReferral } from '../server/citySocial.mjs';
import { cityDay } from '../server/cityClock.mjs';
import { cloudSave, send, useNet } from './net';
import { saveBlocked } from './saveSync';
import { collectShareBonus, receiveTestFunds, useGame } from './store';

export function useCityOpening() {
  const player = useNet(n => n.status === 'on' ? n.me?.id : undefined);
  const total = useNet(n => n.shareTotal || 0), pulling = useNet(n => !!n.pullingSave);
  const created = useGame(s => s.created), paid = useGame(s => s.sharePaid);
  const code = useNet(n => n.shareCode);
  const testFunds = useNet(n => n.testFunds || 0);
  const testFundsPaid = useGame(s => s.testFundsPaid);
  const opening = useRef('');
  useEffect(() => {
    if (!player) return;
    opening.current ||= crypto.randomUUID();
    send({ t: 'city.open', page: opening.current, ref: new URL(location.href).searchParams.get('ref') });
  }, [player]);
  useEffect(() => {
    if (!code) return;
    const url = new URL(location.href);
    if (!url.searchParams.has('ref')) return;
    url.searchParams.delete('ref');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }, [code]);
  useEffect(() => {
    if (player && created && !pulling && total > paid && !saveBlocked() && collectShareBonus(total)) cloudSave();
  }, [player, created, pulling, total, paid]);
  useEffect(() => {
    if (player && created && !pulling && testFunds > testFundsPaid && receiveTestFunds(testFunds)) cloudSave();
  }, [player, created, pulling, testFunds, testFundsPaid]);
}

export function useShareOffer(base: string, eligible = true) {
  const code = useNet(n => eligible ? n.shareCode : undefined);
  const connected = useNet(n => n.status === 'on');
  const claimed = useNet(n => n.shareDay === cityDay(Date.now()));
  let link = base;
  if (validReferral(code) && code) {
    const url = new URL(base);
    if (url.hostname === 'torontodays.com') url.hostname = 'app.torontodays.com';
    if (process.env.NODE_ENV === 'development' && url.hostname === 'app.torontodays.com' && !url.pathname.startsWith('/invite/')) {
      const local = new URL(location.href);
      url.protocol = local.protocol; url.host = local.host; url.pathname = '/play';
    }
    url.searchParams.set('ref', code);
    link = url.href;
  }
  const hint = !eligible ? undefined : !code || !connected ? 'Connect to earn your daily sharing bonus.' :
    claimed ? 'Today’s $' + SHARE_BONUS + ' sharing bonus earned.' :
    'Earn $' + SHARE_BONUS + ' in game cash once a day. Send with your device’s share menu, or have another player open your link.';
  return { link, hint, sent: () => { if (eligible && code) send({ t: 'share.sent', code }); } };
}
