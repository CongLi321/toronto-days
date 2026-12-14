// Only game destinations are carried across the public card page.
export function gameDestination(raw) {
  if (typeof raw !== 'string' || raw.length > 600) return null;
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (!['https://hoodhi.com', 'https://app.hoodhi.com', 'https://torontodays.com', 'https://app.torontodays.com'].includes(url.origin) ||
      !['/', '/play'].includes(url.pathname) || url.username || url.password) return null;
  const game = new URL('https://app.torontodays.com/');
  for (const key of ['visit', 'game', 'arcade', 'room', 'ref']) {
    const value = url.searchParams.get(key);
    if (value && /^[A-Za-z0-9_-]{1,64}$/.test(value)) game.searchParams.set(key, value);
  }
  return game.href;
}

