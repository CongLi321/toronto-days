export const STARTING_VIEWS = 5000;
export const SHARE_BONUS = 100;
export const validReferral = value => typeof value === 'string' && /^[A-Za-z0-9_-]{16}$/.test(value);

export function citySocial(db, { newCode, day, save, notify }) {
  const owners = new Map();
  for (const user of Object.values(db.users)) if (validReferral(user.shareCode)) owners.set(user.shareCode, user.id);
  if (!Number.isSafeInteger(db.gameViews) || db.gameViews < STARTING_VIEWS) db.gameViews = STARTING_VIEWS;

  const balance = user => ({ t: 'share.balance', total: user.shareRewards || 0, day: user.shareDay || '' });
  const award = user => {
    const today = day();
    if (user.shareDay !== today) {
      user.shareDay = today;
      user.shareRewards = (user.shareRewards || 0) + SHARE_BONUS;
      save();
    }
    notify(user.id, balance(user));
  };
  return {
    open(ws, user, message) {
      const page = message.page;
      if (typeof page !== 'string' || !/^[a-f0-9-]{36}$/.test(page) || ws.cityOpened) return null;
      ws.cityOpened = true;
      if (!validReferral(user.shareCode)) {
        let code;
        do { code = newCode(); } while (owners.has(code));
        user.shareCode = code;
        owners.set(code, user.id);
      }
      const recent = user.cityPages || [];
      if (!recent.includes(page)) {
        user.cityPages = [...recent.slice(-31), page];
        db.gameViews++;
        const owner = validReferral(message.ref) && db.users[owners.get(message.ref)];
        if (owner && owner.id !== user.id && !owner.banned) award(owner);
      }
      save();
      return { ...balance(user), t: 'city.opened', code: user.shareCode, views: db.gameViews };
    },
    shared(ws, user, message) {
      if (ws.cityOpened && message.code === user.shareCode && validReferral(message.code)) award(user);
    },
  };
}
