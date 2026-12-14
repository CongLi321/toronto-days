export const HOME_VISIT_ITEMS = 240;
const pageSize = 24;

export function canVisitHome(viewer, host) {
  if (!host?.room || host.banned || viewer.blocked?.includes(host.id) || host.blocked?.includes(viewer.id)) return false;
  return host.id === viewer.id || host.homeOpen === true || !!viewer.friends?.includes(host.id);
}

export function directoryView(users, viewer, filter, online) {
  const q = String(filter.q || '').trim().toLowerCase().slice(0, 40);
  const openOnly = filter.openOnly === true;
  const page = Math.max(0, Math.floor(Number(filter.page) || 0));
  const rows = Object.values(users).filter(host =>
    host.id !== viewer.id && canVisitHome(viewer, host) && (!openOnly || host.homeOpen) &&
    host.name.toLowerCase().includes(q)
  ).map(host => ({
    id: host.id, name: host.name, look: host.look || 0, home: host.room.home,
    items: host.room.furn?.length || 0, on: online(host.id), open: host.homeOpen === true,
    stars: host.homeOpen ? host.homeStars?.length || 0 : 0,
    starred: !!host.homeOpen && !!host.homeStars?.includes(viewer.id)
  }));
  rows.sort((a,b) => (openOnly ? b.stars - a.stars : 0) || Number(b.on) - Number(a.on) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return { q, openOnly, page, total: rows.length, rows: rows.slice(page * pageSize, (page + 1) * pageSize),
    myOpen: !!viewer.homeOpen, myStars: viewer.homeStars?.length || 0, hasRoom: !!viewer.room };
}

export function setHomeStar(viewer, host, on) {
  if (!canVisitHome(viewer, host) || viewer.id === host.id || !host.homeOpen) return false;
  const stars = new Set(host.homeStars || []);
  if (on) stars.add(viewer.id); else stars.delete(viewer.id);
  host.homeStars = [...stars];
  return true;
}
