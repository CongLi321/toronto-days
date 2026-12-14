export const square = 'sp_dengpic';
export const partyStart = Date.parse('2026-12-12T01:00:00Z');
export const partyEnd = partyStart + 3600000;
export const partyPhase = ms => ms < partyStart ? 'before' : ms < partyEnd ? 'live' : 'after';

// Only named public landmarks have a matching district and sp_ door.
export function publicSpot(socket) {
  const match = /^p\.([a-z]{2,12})\.(sp_\1)\.0$/.exec(socket.at || '');
  return match && socket.scene === 'street:' + match[1] ? match[2] : '';
}
export function awardFounder(user, socket, ms) {
  if (!user || user.foundingResident || partyPhase(ms) !== 'live' || publicSpot(socket) !== square) return false;
  user.foundingResident = true;
  return true;
}
export function occupiedSpots(sockets, users, viewer) {
  const counts = Object.create(null);
  for (const [id, tabs] of sockets) {
    if (id === viewer.id || viewer.blocked?.includes(id) || users[id]?.blocked?.includes(viewer.id)) continue;
    for (const tab of tabs) {
      const place = publicSpot(tab);
      if (tab.readyState !== 1 || !place) continue;
      counts[place] = (counts[place] || 0) + 1;
      break;
    }
  }
  return counts;
}
