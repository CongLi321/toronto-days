import type { Msg } from './net';
import type { Plan } from './meetPlans';

export function startAtSquare(search: string) {
  const query = new URLSearchParams(search);
  // Let the existing invitation, game and destination handlers own arrival.
  return !['party', 'visit', 'meet', 'invite', 'game', 'room', 'arcade', 'billboard', 'billboardAd', 'exhibit', 'lap']
    .some(key => query.has(key));
}

// Only server-backed player conversations and accepted two-player plans count.
export function metPlayer(
  me: string | undefined,
  chats: Record<string, Pick<Msg, 'from' | 'to' | 'kind'>[]>,
  plans: Pick<Plan, 'host' | 'guest'>[],
) {
  if (!me) return false;
  if (plans.some(({ host, guest }) => guest && host.id !== guest.id && (host.id === me || guest.id === me))) return true;
  return Object.entries(chats).some(([peer, messages]) => peer !== me &&
    messages.some(m => m.kind === 'text' && m.from === me && m.to === peer) &&
    messages.some(m => m.kind === 'text' && m.from === peer && m.to === me));
}
