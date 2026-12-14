// Keep these public paths stable across builds and domain redirects.
export const logoPath = '/promo/toronto-days/icon.png';
export const favicon = { url: '/favicon-96x96.png', type: 'image/png', sizes: '96x96' };

// Only verified publisher accounts belong in Organization.sameAs.
export const profiles = [
  { label: 'Reddit', url: 'https://www.reddit.com/user/TorontoDays/' },
  { label: 'itch.io', url: 'https://torontodays.itch.io/' },
];
export const community = 'https://www.reddit.com/r/TorontoDays/';
