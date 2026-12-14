import { partyPhase, partyStart, partyEnd } from '../server/firstParty.mjs';

export const partyURL = 'https://torontodays.com/party';
export const partyDate = 'Friday, December 11, 2026 · 8–9 PM Toronto time (EST)';
export function timeLabel(ms: number) {
  const phase = partyPhase(ms);
  if (phase === 'after') return 'The first meetup has ended';
  const mins = Math.ceil(((phase === 'live' ? partyEnd : partyStart) - ms) / 60000);
  if (phase === 'live') return 'Live now · ' + mins + ' min left';
  const days = Math.floor(mins / 1440), hours = Math.floor(mins % 1440 / 60);
  return 'Starts in ' + [days && days+'d', hours && hours+'h', (mins % 60 || !hours && !days) && (mins % 60)+'m'].filter(Boolean).join(' ');
}
