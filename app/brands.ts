// 街上的连锁小店：招牌上的字、招牌颜色、店里的一句说明。
//
// REAL_BRANDS = true 时招牌和店名用真实的品牌名。
// 公开上线前如果没有拿到品牌方的许可，把它改成 false：全部换成不带品牌的写法（generic / genericNote），玩法不变。
// 这里只用了品牌的名字（文字招牌），没有用任何品牌的商标图形、吉祥物、广告歌；说明里也不写对品牌不利的话。
export const REAL_BRANDS = true;

export interface Chain {
  /** 真实的招牌 */ sign: string;
  /** 不用品牌名时招牌上写什么 */ generic: string;
  /** 招牌底色 */ color: string;
  icon: string;
  /** 进店后面板底下的一句说明 */ note: string;
  /** 外卖里显示的短名字（不写就用招牌） */ short?: string; genericShort?: string;
  /** 不用品牌名时的说明（不写就和 note 一样） */ genericNote?: string;
}

export const CHAINS: Record<string, Chain> = {
  mixue: { sign: 'Dairy Queen', generic: 'Cheap ice cream · Lemonade', color: '#e60012', icon: '🍦',
    note: 'A cone is two bucks and change, and a Blizzard stays put even upside down. In summer the lineup goes out the door.',
    genericNote: 'A cone for two bucks and change: the cheapest happiness on this street.' },
  shaxian: { sign: 'Dumpling House', generic: 'Noodles · Dumplings · Stewed soup', color: '#c62828', icon: '🥟',
    note: 'Tossed noodles, wontons, steamed dumplings and a stewed soup: all four for under $35. There\'s one on every street, and it\'s open late.' },
  lamian: { sign: 'Lanzhou Noodles', generic: 'Beef noodle soup', color: '#1b8f3a', icon: '🍜',
    note: 'Clear broth, white radish, red chili oil, green garlic shoots, yellow noodles. The noodles are pulled to order, and you pick the thickness.' },
  huangmen: { sign: 'Braised Chicken Rice', generic: 'Braised Chicken Rice', color: '#b26a00', icon: '🍲',
    note: 'The little clay pot is still bubbling when it lands. Spoon the sauce over rice and you\'ll want a second bowl.' },
  sanjin: { sign: 'Soup Dumplings', generic: 'Soup dumplings · Soy milk', color: '#b71c1c', icon: '🥟',
    note: 'The neighbourhood breakfast spot: the steamers are going by 5 a.m. A basket of buns and a cup of soy milk for eight bucks, and you head to work full.' },
  wallace: { sign: 'Popeyes', generic: 'Fried chicken · Burgers', color: '#d84315', icon: '🍔',
    note: 'A sandwich for ten, a combo for twenty. Fast food for the working stiff.' },
  zhengxin: { sign: 'Fried Chicken & Fries', generic: 'Fried chicken · Sausage', color: '#e53935', icon: '🍗', /* on Front St E at St. Lawrence Market: a plain fried-chicken counter (it was a Taiwanese cutlet chain) */
    note: 'A cutlet bigger than your face, fried and seasoned to order. Eat it as you walk, but careful, it\'s hot.' },
  malatang: { sign: 'Yang\'s Malatang', generic: 'Malatang', color: '#c62828', icon: '🍲',
    note: 'Grab the tongs, pick your own, pay by weight. It never looks like much until it hits the scale.' },
  mcd: { sign: 'McDonald\'s · 24 Hours', generic: 'Burger Place · 24 Hours', color: '#da291c', icon: '🍔', short: 'McDonald\'s', genericShort: 'Burger Place',
    note: 'Open around the clock. People coming off the night shift and people waiting for the first bus sit here for a while. Coffee is under two bucks, with refills.',
    genericNote: 'Open around the clock. People coming off the night shift and people waiting for the first bus sit here for a while.' },
  luckin: { sign: 'Tim Hortons', generic: 'Cheap coffee · Donuts', color: '#0a2c8f', icon: '☕',
    note: 'A double-double for two bucks, plus a donut. Canadians run on it, and on winter mornings the lineup goes out the door.',
    genericNote: 'A coffee for two bucks, plus a donut. On winter mornings the lineup goes out the door.' },
  heytea: { sign: 'Chatime', generic: 'Bubble tea', color: '#1c1c1c', icon: '🧋',
    note: 'Bubble tea, half sugar, less ice. A few years ago you\'d line up half an hour for a cup; now you just order on your phone. A bit pricey, but it looks good in photos.' },
  muwu: { sign: 'Smokehouse BBQ', generic: 'BBQ · Draft beer', color: '#5d4037', icon: '🍖',
    note: 'Brisket, ribs, grilled corn and a pitcher of beer. People just off overtime fill the long tables; this is where the neighbourhood feels alive.',
    genericNote: 'People just off overtime fill the long tables; this is where the neighbourhood feels alive.' },
  mdw: { sign: 'Bagels & Breakfast', generic: 'Bagels · Breakfast sandwiches', color: '#c62828', icon: '🥯',
    note: 'Montreal-style bagels out of the oven all morning, breakfast sandwiches made to order. Half of Liberty Village has had breakfast here on the way to the office.',
    genericNote: 'Bagels out of the oven all morning. Half the neighbourhood has had breakfast here on the way to the office.' },
  fruit: { sign: 'No Frills', generic: 'Discount grocery', color: '#2e9b46', icon: '🍉',
    note: 'The discount grocery with the yellow sign; bring your own bags. Bananas by the pound, and the marked-down fruit by the door makes a fine afternoon snack.',
    genericNote: 'The marked-down fruit by the door makes a fine afternoon snack.' },
  qdm: { sign: 'T&T Supermarket', generic: 'Chinese supermarket', color: '#d32f2f', icon: '🥬',
    note: 'A Chinese supermarket: live fish, greens, hot pot supplies, Lao Gan Ma. Take a lap here when you\'re homesick. Cooked food is marked down after 8 p.m., so the people who finish work late get the better deal.' },
  cainiao: { sign: 'Canada Post', generic: 'Post office · Parcel pickup', color: '#0b63ce', icon: '📦',
    note: 'Everyone with a "delivery notice" stuck on their door lines up here. Half the parcels on the shelves are online orders; the other half were mailed from back home.' },
  sf: { sign: 'UPS · Insured Shipping', generic: 'Courier · Insured Shipping', color: '#1c1c1c', icon: '🚚',
    note: 'Little India\'s gold all ships insured: the clerk fills out a waybill faster than you can type. You can send something back home, too.' },
  leyoujia: { sign: 'Realty Office', generic: 'Real Estate Office', color: '#e08e00', icon: '🏘️',
    note: 'In Toronto\'s Chinese neighbourhoods there\'s a realty office every few hundred metres. The glass door is plastered with listings: basements, shared rooms, one-bedrooms, "near GO train", "utilities and internet included".' },
  myj: { sign: 'Circle K 24H', generic: 'Convenience 24H', color: '#e8452c', icon: '🏪',
    note: 'Ontario\'s most common corner store; there\'s one beside every gas station. Milk and lottery tickets, even at midnight.' },
};

/** 4S 店里的车：[真实的品牌, 不用品牌名时怎么叫]。和招牌一样只用名字，不用车标、不用具体车型的名字
 *  2026-11-28 (the big showroom): the owner wants no real car brands, so both spellings are the same Toronto-flavoured model name and REAL_BRANDS no longer changes them */
export const CAR_NAMES: Record<string, [string, string]> = {
  mini: ['Maple Compact', 'Maple Compact'], suv: ['Huron SUV', 'Huron SUV'], audi: ['Lakeshore Sedan', 'Lakeshore Sedan'], bmw: ['Don Valley Coupe', 'Don Valley Coupe'], lux: ['Bay St Executive', 'Bay St Executive'],
  ev: ['Northstar EV', 'Northstar EV'], minivan: ['Rideau Minivan', 'Rideau Minivan'], pickup: ['Muskoka Pickup', 'Muskoka Pickup'],
};
/** 车叫什么（看 REAL_BRANDS） */
export const carName = (id: string): string => CAR_NAMES[id][REAL_BRANDS ? 0 : 1];
/** 招牌上写什么（看 REAL_BRANDS） */
export const chainSign = (id: string): string => (REAL_BRANDS ? CHAINS[id].sign : CHAINS[id].generic);
/** 外卖里显示的店名 */
export const chainShort = (id: string): string => (REAL_BRANDS ? CHAINS[id].short ?? CHAINS[id].sign : CHAINS[id].genericShort ?? CHAINS[id].generic);
/** 店里的那句说明（看 REAL_BRANDS） */
export const chainNote = (id: string): string => (REAL_BRANDS ? CHAINS[id].note : CHAINS[id].genericNote ?? CHAINS[id].note);
/** 布局里一栋连锁店要用的三样：招牌、招牌颜色、进去是哪个场所 */
export const shop = (id: string, place: string = id): { sign: string; c: string; place: string } => ({ sign: chainSign(id), c: CHAINS[id].color, place });
/** 按招牌上的字反查是哪家连锁（老街区的招牌是按名字排的） */
const BY_SIGN: Record<string, string> = Object.assign(Object.create(null), Object.fromEntries(Object.entries(CHAINS).flatMap(([id, c]) => [[c.sign, id], [c.generic, id]])));
export const chainOfSign = (sign: string): string | undefined => BY_SIGN[sign];
