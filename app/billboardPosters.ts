export interface BillboardPoster {
  id: string;
  brand: string;
  title: string;
  image: string;
  ink: string;
  paper: string;
  wide?: boolean;
  link: { category: string; label: string; url: string };
}

export const POSTER_ROTATION_MS = 15_000;

export const POSTERS: BillboardPoster[] = [
  {id:'hotpot', brand:'Haidilao', title:'Haidilao Hot Pot', image:'/billboards/haidilao-hot-pot.webp', ink:'#fff1d3', paper:'#741711', wide:true, link:{category:'Food & drink', label:'Visit Haidilao', url:'https://www.haidilao-inc.com/ca'}},
  {
    id:'bell', brand:'Bell', title:'Bell phones & plans',
    image:'/billboards/bell-mobility.webp', ink:'#ffffff', paper:'#0066a4', wide:true,
    link:{category:'Phones & plans', label:'See Bell offers', url:'https://www.bell.ca/Bell-Promotions/Offers'},
  },
  {
    id:'blue-mountain', brand:'Blue Mountain Resort', title:'Blue Mountain winter lift tickets',
    image:'/billboards/blue-mountain-ski.webp', ink:'#12364c', paper:'#e5eed9', wide:true,
    link:{category:'Ontario ski trips', label:'Explore lift tickets', url:'https://www.bluemountain.ca/plan-your-trip/day-tickets/winter-lift-tickets'},
  },
];

const BELL_BLACK_FRIDAY: BillboardPoster = {
  id:'bell', brand:'Bell', title:'Bell Black Friday phone deals',
  image:'/billboards/bell-black-friday.webp', ink:'#f5f8ff', paper:'#101423', wide:true,
  link:{category:'Phones & plans', label:'See Black Friday offers', url:'https://www.bell.ca/Bell-Promotions/Black-Friday'},
};

// Toronto midnight at the start of Black Friday and immediately after the last day of the promotion.
const starts = Date.parse('2026-11-27T00:00:00-05:00');
const ends = Date.parse('2026-12-02T00:00:00-05:00');

export function isBellBlackFriday(now = Date.now()) {
  return now >= starts && now < ends;
}

export function posterAt(index: number, blackFriday = isBellBlackFriday()) {
  const poster = POSTERS[index] || POSTERS[0];
  return poster.id === 'bell' && blackFriday ? BELL_BLACK_FRIDAY : poster;
}

export function watchPosterSchedule(onChange: () => void) {
  let previous = isBellBlackFriday();
  let timer: number | undefined;
  function refresh() {
    window.clearTimeout(timer);
    const now = Date.now();
    const active = isBellBlackFriday(now);
    if (active !== previous) {
      previous = active;
      onChange();
    }
    const next = now < starts ? starts : ends;
    if (next > now) timer = window.setTimeout(refresh, Math.min(next - now, 2147483647));
  }
  refresh();
  document.addEventListener('visibilitychange', refresh);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', refresh);
  };
}
